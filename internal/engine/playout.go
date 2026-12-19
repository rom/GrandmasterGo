package engine

// Fast random games ("playouts") for the Monte-Carlo search and for the
// ownership estimate used to find dead stones.

// rng is a small xorshift64* generator (deterministic per seed, no locks).
type rng struct{ s uint64 }

func newRNG(seed uint64) *rng {
	if seed == 0 {
		seed = 0x2545f4914f6cdd1d
	}
	return &rng{s: seed}
}

func (r *rng) next() uint64 {
	r.s ^= r.s >> 12
	r.s ^= r.s << 25
	r.s ^= r.s >> 27
	return r.s * 0x2545f4914f6cdd1d
}

// intn returns 0..n-1.
func (r *rng) intn(n int) int { return int((r.next() >> 33) % uint64(n)) }

// float returns [0, 1).
func (r *rng) float() float64 { return float64(r.next()>>11) / (1 << 53) }

// playout holds reusable buffers for random games on one board size.
type playout struct {
	b       *Board
	empties []int
	pos     []int // index of a point in empties, -1 when not empty
	capBuf  []int
	r       *rng
	// first colour to play each point during the current simulation (AMAF)
	amaf []Color
	// points lists every on-board point index
	points []int
}

func newPlayout(n int, r *rng) *playout {
	b := NewBoard(n)
	pl := &playout{b: b, r: r, pos: make([]int, len(b.color)), amaf: make([]Color, len(b.color))}
	pl.empties = make([]int, 0, n*n)
	pl.capBuf = make([]int, 0, n*n)
	for y := 0; y < n; y++ {
		for x := 0; x < n; x++ {
			pl.points = append(pl.points, b.Pt(x, y))
		}
	}
	return pl
}

// reset copies a position and rebuilds the empty-point list.
func (pl *playout) reset(src *Board) {
	pl.b.CopyFrom(src)
	pl.empties = pl.empties[:0]
	for i, c := range pl.b.color {
		pl.pos[i] = -1
		if c == Empty {
			pl.pos[i] = len(pl.empties)
			pl.empties = append(pl.empties, i)
		}
		pl.amaf[i] = Empty
	}
}

func (pl *playout) removeEmpty(p int) {
	i := pl.pos[p]
	if i < 0 {
		return
	}
	last := pl.empties[len(pl.empties)-1]
	pl.empties[i] = last
	pl.pos[last] = i
	pl.empties = pl.empties[:len(pl.empties)-1]
	pl.pos[p] = -1
}

func (pl *playout) addEmpty(p int) {
	if pl.pos[p] >= 0 {
		return
	}
	pl.pos[p] = len(pl.empties)
	pl.empties = append(pl.empties, p)
}

// play plays a legal move (0 = pass) and keeps the empty list in sync.
func (pl *playout) play(p int, c Color) {
	if p == 0 {
		pl.b.Ko = 0
		return
	}
	pl.capBuf = pl.capBuf[:0]
	pl.b.Play(p, c, &pl.capBuf)
	pl.removeEmpty(p)
	for _, q := range pl.capBuf {
		pl.addEmpty(q)
	}
	if pl.amaf[p] == Empty {
		pl.amaf[p] = c
	}
}

// selfAtari estimates whether c at p leaves the new group with a single
// liberty without capturing anything (cheap approximation).
func selfAtari(b *Board, p int, c Color) (bool, int) {
	if b.WouldCapture(p, c) {
		return false, 0
	}
	libs := 0
	size := 1
	var seenLib [4]int
	nl := 0
	for _, d := range b.nb {
		q := p + d
		switch b.color[q] {
		case Empty:
			seenLib[nl] = q
			nl++
			libs++
		case c:
			size += b.GroupSize(q)
			if !b.InAtari(q) {
				libs += 2 // has at least one liberty other than p
			} else if l := b.AtariLib(q); l != p {
				dup := false
				for i := 0; i < nl; i++ {
					if seenLib[i] == l {
						dup = true
					}
				}
				if !dup {
					libs++
				}
			}
		}
		if libs >= 2 {
			return false, size
		}
	}
	return libs <= 1, size
}

// goodRandom reports whether p is an acceptable random move for c.
func (pl *playout) goodRandom(p int, c Color) bool {
	b := pl.b
	if b.color[p] != Empty || p == b.Ko {
		return false
	}
	if b.IsEye(p, c) {
		return false
	}
	if b.IsSuicide(p, c) {
		return false
	}
	if sa, size := selfAtari(b, p, c); sa {
		if size >= 3 || (size == 2 && pl.r.intn(4) != 0) || (size == 1 && pl.r.intn(3) == 0) {
			return false
		}
	}
	return true
}

// heuristicMove looks for tactical replies around the last move: capture
// the last stone when in atari, save own stones put in atari, and play
// close to the last move.
func (pl *playout) heuristicMove(last int, c Color) int {
	b := pl.b
	if last == 0 {
		return 0
	}
	o := c.Opp()
	// 1. capture the group that just moved when it is in atari
	if b.color[last] == o && b.InAtari(last) {
		lib := b.AtariLib(last)
		if b.IsLegalSimple(lib, c, false) == nil {
			return lib
		}
	}
	// 2. own groups next to the last move put in atari: escape or counter-capture
	for _, d := range b.nb {
		q := last + d
		if b.color[q] != c || !b.InAtari(q) {
			continue
		}
		// counter-capture an adjacent enemy group in atari
		if m := pl.captureAdjacent(q, c); m != 0 {
			return m
		}
		lib := b.AtariLib(q)
		if b.IsLegalSimple(lib, c, false) == nil {
			if sa, _ := selfAtari(b, lib, c); !sa {
				return lib
			}
		}
	}
	// 3. a capture anywhere near (8-neighbourhood)
	w := b.W
	start := pl.r.intn(8)
	nbr8 := [8]int{-1, 1, -w, w, -w - 1, -w + 1, w - 1, w + 1}
	for i := 0; i < 8; i++ {
		q := last + nbr8[(start+i)&7]
		if b.color[q] == Empty && b.WouldCapture(q, c) && q != b.Ko {
			return q
		}
	}
	// 4. contiguous play with some probability
	if pl.r.intn(2) == 0 {
		for i := 0; i < 8; i++ {
			q := last + nbr8[(start+i)&7]
			if b.color[q] == Empty && pl.goodRandom(q, c) {
				return q
			}
		}
	}
	return 0
}

func (pl *playout) captureAdjacent(group int, c Color) int {
	b := pl.b
	o := c.Opp()
	h := int(b.head[group])
	s := h
	for {
		for _, d := range b.nb {
			q := s + d
			if b.color[q] == o && b.InAtari(q) {
				lib := b.AtariLib(q)
				if b.IsLegalSimple(lib, c, false) == nil {
					return lib
				}
			}
		}
		s = int(b.next[s])
		if s == h {
			return 0
		}
	}
}

// randomMove picks a random acceptable move, or 0 (pass).
func (pl *playout) randomMove(c Color) int {
	n := len(pl.empties)
	if n == 0 {
		return 0
	}
	start := pl.r.intn(n)
	for i := 0; i < n; i++ {
		p := pl.empties[(start+i)%n]
		if pl.goodRandom(p, c) {
			return p
		}
	}
	return 0
}

// run plays the game to the end from the current position with c to move.
// It returns the area score difference (Black - White) without komi.
func (pl *playout) run(c Color, last int, maxMoves int) int {
	passes := 0
	for i := 0; i < maxMoves && passes < 2; i++ {
		m := 0
		if pl.r.intn(10) < 9 {
			m = pl.heuristicMove(last, c)
		}
		if m == 0 {
			m = pl.randomMove(c)
		}
		if m == 0 {
			passes++
		} else {
			passes = 0
		}
		pl.play(m, c)
		last = m
		c = c.Opp()
	}
	return pl.areaDiff()
}

// areaDiff counts stones plus single-colour-bordered empty points.
func (pl *playout) areaDiff() int {
	b := pl.b
	s := 0
	for _, p := range pl.points {
		switch b.color[p] {
		case Black:
			s++
		case White:
			s--
		case Empty:
			s += int(pl.emptyOwner(p))
		}
	}
	return s
}

// emptyOwner: +1 if all neighbours are black, -1 if all white, else 0.
func (pl *playout) emptyOwner(p int) int8 {
	b := pl.b
	var bl, wh bool
	for _, d := range b.nb {
		switch b.color[p+d] {
		case Black:
			bl = true
		case White:
			wh = true
		}
	}
	switch {
	case bl && !wh:
		return 1
	case wh && !bl:
		return -1
	}
	return 0
}

// owner returns +1/-1/0 ownership of point p at the end of a playout.
func (pl *playout) owner(p int) int8 {
	switch pl.b.color[p] {
	case Black:
		return 1
	case White:
		return -1
	}
	return pl.emptyOwner(p)
}
