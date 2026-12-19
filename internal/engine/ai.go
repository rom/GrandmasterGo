package engine

import (
	"math"
	"sort"
	"time"
)

// Level configures the strength of the AI.
type Level struct {
	ID string `json:"id"`
	// Playouts per move on a 9x9 board; scaled down for larger boards
	// together with MaxMillis.
	Playouts  int `json:"playouts"`
	MaxMillis int `json:"maxMillis"`
	// Temperature for choosing among the searched moves (0 = best).
	Temp float64 `json:"temp"`
	// Blunder is the probability of playing a plausible random move.
	Blunder float64 `json:"blunder"`
	// PolicyOnly plays from the heuristics without a search (very weak).
	PolicyOnly bool `json:"policyOnly"`
	// Resigns when hopeless.
	Resigns bool `json:"resigns"`
}

// Levels by difficulty id.
var Levels = map[string]Level{
	"super-easy": {ID: "super-easy", PolicyOnly: true, Blunder: 0.45, Temp: 1},
	"easy":       {ID: "easy", Playouts: 300, MaxMillis: 600, Temp: 0.8, Blunder: 0.12},
	"normal":     {ID: "normal", Playouts: 2000, MaxMillis: 1500, Temp: 0.3, Blunder: 0.03, Resigns: true},
	"hard":       {ID: "hard", Playouts: 7000, MaxMillis: 3000, Temp: 0.08, Resigns: true},
	"super-hard": {ID: "super-hard", Playouts: 20000, MaxMillis: 6000, Temp: 0.02, Resigns: true},
	"insane":     {ID: "insane", Playouts: 60000, MaxMillis: 12000, Resigns: true},
}

// LevelIDs in increasing strength.
var LevelIDs = []string{"super-easy", "easy", "normal", "hard", "super-hard", "insane"}

// Candidate is one evaluated move.
type Candidate struct {
	X       int     `json:"x"`
	Y       int     `json:"y"`
	Pass    bool    `json:"pass,omitempty"`
	Visits  int     `json:"visits"`
	WinRate float64 `json:"winrate"`
}

// Thought is the result of a search.
type Thought struct {
	Move       Move        `json:"move"`
	WinRate    float64     `json:"winrate"` // for the player to move, 0..1
	Playouts   int         `json:"playouts"`
	Millis     int         `json:"millis"`
	Candidates []Candidate `json:"candidates"`
	// Ownership from the search playouts, -1 (white) .. 1 (black), y*n+x.
	Ownership []float32 `json:"ownership,omitempty"`
	// Lead is the estimated score lead for Black (komi included).
	Lead float64 `json:"lead"`
}

type node struct {
	move     int32
	color    Color // colour that played move
	n, w     float32
	rn, rw   float32
	children []node
	expanded bool
}

// Search is a Monte-Carlo tree search with RAVE and heuristic priors.
type Search struct {
	g     *Game
	root  node
	pl    *playout
	r     *rng
	own   []float64
	sims  int
	komi  float64
	moveN int
	maxPl int
	path  []*node
}

func effectiveKomi(g *Game) float64 {
	k := g.Setup.Rules.Komi
	h := g.Setup.Handicap
	switch g.Setup.Rules.HandicapComp {
	case "n":
		k += float64(h)
	case "n-1":
		if h > 1 {
			k += float64(h - 1)
		}
	}
	if g.Setup.Rules.Scoring == ScoreTerritory {
		// playouts count area; with territory scoring the difference is the
		// prisoners balance, which area already reflects up to one point.
		return k
	}
	return k
}

// NewSearch prepares a search from the current position of g.
func NewSearch(g *Game, seed uint64) *Search {
	r := newRNG(seed)
	s := &Search{g: g, r: r, pl: newPlayout(g.Size(), r), komi: effectiveKomi(g), moveN: len(g.Moves)}
	s.own = make([]float64, g.Size()*g.Size())
	s.maxPl = g.Size() * g.Size() * 3
	return s
}

// Think runs the search for the given level.
func Think(g *Game, lv Level, seed uint64) Thought {
	start := time.Now()
	s := NewSearch(g, seed)
	if g.Over {
		return Thought{Move: Move{Color: g.ToPlay, Pass: true}}
	}
	if lv.PolicyOnly {
		m := s.policyMove(lv)
		return Thought{Move: m, WinRate: 0.5, Millis: int(time.Since(start).Milliseconds())}
	}
	n := g.Size()
	playouts := lv.Playouts
	// larger boards cost more per playout: keep thinking time reasonable
	scale := 81.0 / float64(n*n)
	playouts = int(float64(playouts) * math.Max(0.25, math.Sqrt(scale)))
	if playouts < 50 {
		playouts = 50
	}
	deadline := start.Add(time.Duration(lv.MaxMillis) * time.Millisecond)
	s.run(playouts, deadline)
	t := s.result(lv)
	t.Millis = int(time.Since(start).Milliseconds())
	return t
}

func (s *Search) run(playouts int, deadline time.Time) {
	s.expand(&s.root, s.g.Board, s.g.ToPlay, true)
	for i := 0; i < playouts; i++ {
		if i&31 == 31 && !deadline.IsZero() && time.Now().After(deadline) {
			break
		}
		s.simulate()
	}
}

func (s *Search) simulate() {
	g := s.g
	pl := s.pl
	pl.reset(g.Board)
	path := s.path[:0]
	path = append(path, &s.root)
	nd := &s.root
	c := g.ToPlay
	last := 0
	if k := len(g.Moves); k > 0 && !g.Moves[k-1].Pass {
		last = pl.b.Pt(g.Moves[k-1].X, g.Moves[k-1].Y)
	}
	passes := g.Passes
	depth := 0
	for passes < 2 {
		if !nd.expanded {
			expandAt := float32(2)
			if g.Size() > 9 {
				expandAt = float32(g.Size() / 3)
			}
			if nd.n-priorVisits < expandAt {
				break
			}
			s.expand(nd, pl.b, c, false)
		}
		if len(nd.children) == 0 {
			break
		}
		ch := s.selectChild(nd)
		pl.play(int(ch.move), c)
		path = append(path, ch)
		if ch.move == 0 {
			passes++
		} else {
			passes = 0
		}
		last = int(ch.move)
		c = c.Opp()
		nd = ch
		depth++
	}
	var diff int
	if passes >= 2 {
		diff = pl.areaDiff()
	} else {
		diff = pl.run(c, last, s.maxPl)
	}
	result := float64(diff) - s.komi
	var bw float32 // 1 if Black wins
	if result > 0 {
		bw = 1
	}
	for _, p := range pl.points {
		i := s.idx(p)
		s.own[i] += float64(pl.owner(p))
	}
	s.sims++
	// back-propagate
	for i, nd := range path {
		if i > 0 {
			nd.n++
			if (nd.color == Black) == (bw == 1) {
				nd.w++
			}
		} else {
			nd.n++
		}
		// RAVE: children whose move was first played by their colour later on
		for j := range nd.children {
			ch := &nd.children[j]
			if ch.move == 0 {
				continue
			}
			if pl.amaf[ch.move] == ch.color {
				ch.rn++
				if (ch.color == Black) == (bw == 1) {
					ch.rw++
				}
			}
		}
	}
	s.path = path[:0]
}

func (s *Search) idx(p int) int {
	x, y := s.pl.b.XY(p)
	return y*s.g.Size() + x
}

const (
	priorVisits = 10
	raveBias    = 1.0 / 2500
	explore     = 0.2
)

func (s *Search) selectChild(nd *node) *node {
	best := -1.0
	var bc *node
	logN := math.Log(float64(nd.n) + 1)
	for i := range nd.children {
		ch := &nd.children[i]
		q := float64(ch.w / ch.n)
		v := q
		if ch.rn > 0 {
			rq := float64(ch.rw / ch.rn)
			beta := float64(ch.rn) / (float64(ch.rn) + float64(ch.n) + float64(ch.rn)*float64(ch.n)*raveBias)
			v = (1-beta)*q + beta*rq
		}
		v += explore * math.Sqrt(logN/float64(ch.n))
		v += s.r.float() * 1e-6
		if v > best {
			best, bc = v, ch
		}
	}
	return bc
}

type scored struct {
	p     int
	prior float32
}

// expand creates the children of nd for colour c on board b.
func (s *Search) expand(nd *node, b *Board, c Color, root bool) {
	nd.expanded = true
	n := b.N
	var moves []scored
	for y := 0; y < n; y++ {
		for x := 0; x < n; x++ {
			p := b.Pt(x, y)
			if b.color[p] != Empty || b.IsEye(p, c) {
				continue
			}
			if root {
				if s.g.Check(x, y, c) != nil {
					continue
				}
			} else if b.IsLegalSimple(p, c, false) != nil {
				continue
			}
			moves = append(moves, scored{p, s.prior(b, p, c)})
		}
	}
	sort.Slice(moves, func(i, j int) bool { return moves[i].prior > moves[j].prior })
	if !root {
		k := 10 + n*n/8
		if len(moves) > k {
			moves = moves[:k]
		}
	}
	occupied := n*n - len(s.pl.empties)
	allowPass := root || len(moves) < 3 || s.moveN > n*n/3 || occupied > n*n/2
	nd.children = make([]node, 0, len(moves)+1)
	for _, m := range moves {
		w := m.prior * priorVisits
		nd.children = append(nd.children, node{move: int32(m.p), color: c, n: priorVisits, w: w, rn: 0, rw: 0})
	}
	if allowPass {
		pw := float32(0.1)
		if len(moves) == 0 || s.moveN > n*n/2 {
			pw = 0.45
		}
		nd.children = append(nd.children, node{move: 0, color: c, n: priorVisits, w: pw * priorVisits})
	}
}

// prior returns a heuristic win expectation 0..1 for c playing at p.
func (s *Search) prior(b *Board, p int, c Color) float32 {
	v := float32(0.5)
	n := b.N
	x, y := b.XY(p)
	line := min(min(x, y), min(n-1-x, n-1-y)) // 0 = edge
	stones := n*n - countEmpty(b)
	opening := stones < n*n/6
	// captures and saving stones
	o := c.Opp()
	for _, d := range b.nb {
		q := p + d
		switch b.color[q] {
		case o:
			if b.InAtari(q) {
				v += 0.15 + float32(min(b.GroupSize(q), 6))*0.04
			}
		case c:
			if b.InAtari(q) {
				v += 0.12 + float32(min(b.GroupSize(q), 6))*0.03
			}
		}
	}
	if sa, size := selfAtari(b, p, c); sa {
		if size >= 2 {
			v -= 0.3
		} else {
			v -= 0.1
		}
	}
	// geometry: in the opening play on the third and fourth lines, corners first
	if n >= 9 {
		switch line {
		case 0:
			v -= 0.12
			if opening {
				v -= 0.18
			}
		case 1:
			if opening {
				v -= 0.15
			}
		case 2, 3:
			if opening {
				v += 0.1
				if n >= 13 && s.cornerEmpty(b, x, y) {
					v += 0.1
				}
			}
		}
	}
	// local fights: near other stones
	near := false
	w := b.W
	for _, d := range [8]int{-1, 1, -w, w, -w - 1, -w + 1, w - 1, w + 1} {
		if col := b.color[p+d]; col == Black || col == White {
			near = true
			break
		}
	}
	// Random playouts overvalue the centre; in the opening of the larger
	// boards keep away from it unless there is contact.
	if n >= 13 && line >= 4 && !near && stones < n*n/8 {
		v -= 0.08
		if stones < n*n/16 {
			v -= 0.07
		}
	}
	if near {
		v += 0.03
	} else if !opening && line == 0 {
		v -= 0.05
	}
	if v < 0.02 {
		v = 0.02
	}
	if v > 0.98 {
		v = 0.98
	}
	return v
}

// cornerEmpty reports whether (x, y) lies in a corner area (within 6
// lines of two edges) with no stones in it yet.
func (s *Search) cornerEmpty(b *Board, x, y int) bool {
	n := b.N
	cx, cy := x < 6, y < 6
	if x >= n-6 {
		cx = true
	}
	if y >= n-6 {
		cy = true
	}
	if !cx || !cy {
		return false
	}
	x0, x1 := 0, 6
	if x >= n-6 {
		x0, x1 = n-6, n
	}
	y0, y1 := 0, 6
	if y >= n-6 {
		y0, y1 = n-6, n
	}
	for yy := y0; yy < y1; yy++ {
		for xx := x0; xx < x1; xx++ {
			if b.At(xx, yy) != Empty {
				return false
			}
		}
	}
	return true
}

func countEmpty(b *Board) int {
	k := 0
	for _, c := range b.color {
		if c == Empty {
			k++
		}
	}
	return k
}

// result picks the move and fills the statistics.
func (s *Search) result(lv Level) Thought {
	g := s.g
	n := g.Size()
	t := Thought{Playouts: s.sims}
	kids := s.root.children
	sort.SliceStable(kids, func(i, j int) bool { return kids[i].n > kids[j].n })
	for i, ch := range kids {
		if i >= 6 {
			break
		}
		cand := Candidate{Visits: int(ch.n - priorVisits), WinRate: float64(ch.w / ch.n)}
		if ch.move == 0 {
			cand.Pass = true
		} else {
			cand.X, cand.Y = g.Board.XY(int(ch.move))
		}
		t.Candidates = append(t.Candidates, cand)
	}
	// ownership & lead
	if s.sims > 0 {
		t.Ownership = make([]float32, n*n)
		lead := -s.komi
		for i, v := range s.own {
			o := v / float64(s.sims)
			t.Ownership[i] = float32(o)
			lead += o
		}
		t.Lead = math.Round(lead*2) / 2
	}
	if len(kids) == 0 {
		t.Move = Move{Color: g.ToPlay, Pass: true}
		return t
	}
	best := kids[0]
	t.WinRate = float64(best.w / best.n)
	// resign when hopeless
	if lv.Resigns && t.WinRate < 0.06 && s.sims >= 200 && len(g.Moves) > n*n/3 {
		t.Move = Move{Color: g.ToPlay, Resign: true}
		return t
	}
	// pass when the opponent passed and passing wins
	if g.Passes == 1 && s.passWins(t.Ownership) {
		t.Move = Move{Color: g.ToPlay, Pass: true}
		return t
	}
	choice := best
	if lv.Temp > 0 && len(kids) > 1 {
		choice = s.sample(kids, lv.Temp)
	}
	if lv.Blunder > 0 && s.r.float() < lv.Blunder {
		if m := s.policyMove(lv); !m.Pass {
			return Thought{Move: m, WinRate: t.WinRate, Playouts: t.Playouts, Candidates: t.Candidates, Ownership: t.Ownership, Lead: t.Lead}
		}
	}
	if choice.move == 0 {
		t.Move = Move{Color: g.ToPlay, Pass: true}
	} else {
		x, y := g.Board.XY(int(choice.move))
		t.Move = Move{Color: g.ToPlay, X: x, Y: y}
	}
	// don't fill own territory late in the game when passing is as good
	if !t.Move.Pass && len(g.Moves) > n*n/2 && t.Ownership != nil {
		own := float64(t.Ownership[t.Move.Y*n+t.Move.X])
		if g.ToPlay == White {
			own = -own
		}
		if own > 0.9 || own < -0.9 {
			for _, ch := range kids {
				if ch.move == 0 && float64(ch.w/ch.n) >= t.WinRate-0.02 {
					t.Move = Move{Color: g.ToPlay, Pass: true}
				}
			}
		}
	}
	return t
}

func (s *Search) sample(kids []node, temp float64) node {
	var weights []float64
	total := 0.0
	for _, ch := range kids {
		v := float64(ch.n - priorVisits)
		if v < 1 {
			weights = append(weights, 0)
			continue
		}
		wt := math.Pow(v, 1/temp)
		weights = append(weights, wt)
		total += wt
	}
	if total <= 0 {
		return kids[0]
	}
	r := s.r.float() * total
	for i, wt := range weights {
		r -= wt
		if r <= 0 {
			return kids[i]
		}
	}
	return kids[0]
}

// passWins reports whether the player to move wins if the game ends now,
// with dead stones estimated from the ownership.
func (s *Search) passWins(own []float32) bool {
	if own == nil {
		return false
	}
	dead := DeadFromOwnership(s.g.Board, own)
	sc := s.g.Score(dead)
	return sc.Winner == s.g.ToPlay
}

// policyMove plays a heuristic move without search (weak levels and blunders).
func (s *Search) policyMove(lv Level) Move {
	g := s.g
	b := g.Board
	c := g.ToPlay
	n := b.N
	type cand struct {
		x, y int
		v    float32
	}
	var cs []cand
	for y := 0; y < n; y++ {
		for x := 0; x < n; x++ {
			p := b.Pt(x, y)
			if b.color[p] != Empty || b.IsEye(p, c) || g.Check(x, y, c) != nil {
				continue
			}
			cs = append(cs, cand{x, y, s.prior(b, p, c)})
		}
	}
	if len(cs) == 0 {
		return Move{Color: c, Pass: true}
	}
	// late in the game a weak player passes when the opponent passed
	if g.Passes == 1 && len(g.Moves) > n*n/3 {
		return Move{Color: c, Pass: true}
	}
	// weighted choice: priors to a power, with random blunders
	if s.r.float() < lv.Blunder {
		k := cs[s.r.intn(len(cs))]
		return Move{Color: c, X: k.x, Y: k.y}
	}
	total := 0.0
	ws := make([]float64, len(cs))
	for i, k := range cs {
		ws[i] = math.Pow(float64(k.v), 6)
		total += ws[i]
	}
	r := s.r.float() * total
	for i, k := range cs {
		r -= ws[i]
		if r <= 0 {
			return Move{Color: c, X: k.x, Y: k.y}
		}
	}
	k := cs[len(cs)-1]
	return Move{Color: c, X: k.x, Y: k.y}
}

// Ownership estimates who owns each point by random playouts from the
// current position: -1 white .. 1 black, index y*n+x.
func Ownership(g *Game, playouts int, seed uint64) []float32 {
	n := g.Size()
	r := newRNG(seed)
	pl := newPlayout(n, r)
	acc := make([]float64, n*n)
	last := 0
	if k := len(g.Moves); k > 0 && !g.Moves[k-1].Pass && !g.Moves[k-1].Resign {
		last = g.Board.Pt(g.Moves[k-1].X, g.Moves[k-1].Y)
	}
	for i := 0; i < playouts; i++ {
		pl.reset(g.Board)
		pl.b.Ko = 0
		c := g.ToPlay
		if i%2 == 1 {
			c = c.Opp() // alternate who moves first: both get to resolve
		}
		pl.run(c, last, n*n*3)
		for k, p := range pl.points {
			acc[k] += float64(pl.owner(p))
		}
	}
	out := make([]float32, n*n)
	for i, v := range acc {
		out[i] = float32(v / float64(max(playouts, 1)))
	}
	return out
}

// DeadFromOwnership marks groups whose points mostly belong to the
// opponent as dead; returns indices y*n+x.
func DeadFromOwnership(b *Board, own []float32) []int {
	n := b.N
	seen := make([]bool, len(b.color))
	var dead []int
	var grp []int
	for y := 0; y < n; y++ {
		for x := 0; x < n; x++ {
			p := b.Pt(x, y)
			c := b.color[p]
			if (c != Black && c != White) || seen[p] {
				continue
			}
			grp = b.Group(p, grp[:0])
			sum := 0.0
			for _, q := range grp {
				seen[q] = true
				qx, qy := b.XY(q)
				sum += float64(own[qy*n+qx])
			}
			avg := sum / float64(len(grp))
			if (c == Black && avg < -0.3) || (c == White && avg > 0.3) {
				for _, q := range grp {
					qx, qy := b.XY(q)
					dead = append(dead, qy*n+qx)
				}
			}
		}
	}
	sort.Ints(dead)
	return dead
}
