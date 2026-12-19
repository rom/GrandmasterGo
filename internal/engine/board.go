// Package engine implements the game of Go (baduk, weiqi): board, rules
// variants (Japanese, Korean, Chinese, AGA, New Zealand, Ing, Tromp-Taylor,
// stone scoring), scoring, SGF and a Monte-Carlo tree search AI.
//
// The same package is compiled into the server (to validate submitted games
// for the top-10 lists) and to WebAssembly for the browser (rules, AI, score
// estimation), so the client and the server always agree on the rules.
package engine

import (
	"errors"
	"fmt"
)

// Color of a point.
type Color uint8

const (
	Empty Color = iota
	Black
	White
	Border
)

// Opp returns the opposing colour.
func (c Color) Opp() Color { return 3 - c }

// String implements fmt.Stringer.
func (c Color) String() string {
	switch c {
	case Black:
		return "B"
	case White:
		return "W"
	case Empty:
		return "."
	}
	return "#"
}

// Limits for the board size.
const (
	MinSize = 5
	MaxSize = 25
)

// Errors returned for illegal moves.
var (
	ErrOccupied = errors.New("point is occupied")
	ErrSuicide  = errors.New("suicide is not allowed")
	ErrKo       = errors.New("ko: the stone cannot be retaken immediately")
	ErrSuperko  = errors.New("superko: the position would repeat")
	ErrOutside  = errors.New("point is outside the board")
	ErrOver     = errors.New("the game is over")
)

// Board is a Go position with incremental group bookkeeping.
//
// Points are stored in a one-dimensional array with a one-point border
// around the board ("padded" layout), index = (y+1)*W + (x+1) with
// W = size+2. For every group the head stone holds the number of
// pseudo-liberties (adjacencies to empty points, duplicates counted), their
// index sum and squared sum. A group is in atari when all pseudo-liberties
// are the same point, i.e. pl*sumSq == sum*sum. This is cheap enough for
// hundreds of thousands of playout moves per second.
type Board struct {
	N     int
	W     int
	color []Color
	next  []int32 // circular list of the stones of a group
	head  []int32 // group head of each stone
	size  []int32 // stones in the group (head only)
	pl    []int32 // pseudo-liberties (head only)
	sum   []int64
	sumSq []int64
	// Ko is the point that may not be played next (simple ko), or 0.
	Ko   int
	Hash uint64
	// Captures[c] = stones captured by colour c.
	Captures [3]int
	// scratch
	nb  [4]int
	buf []int
}

// NewBoard returns an empty board of size n.
func NewBoard(n int) *Board {
	if n < MinSize || n > MaxSize {
		panic(fmt.Sprintf("engine: board size %d out of range", n))
	}
	w := n + 2
	b := &Board{N: n, W: w}
	cells := w * w
	b.color = make([]Color, cells)
	b.next = make([]int32, cells)
	b.head = make([]int32, cells)
	b.size = make([]int32, cells)
	b.pl = make([]int32, cells)
	b.sum = make([]int64, cells)
	b.sumSq = make([]int64, cells)
	for i := range b.color {
		x, y := i%w, i/w
		if x == 0 || y == 0 || x == w-1 || y == w-1 {
			b.color[i] = Border
		}
	}
	b.nb = [4]int{-1, 1, -w, w}
	b.buf = make([]int, 0, cells)
	return b
}

// Clone returns a deep copy.
func (b *Board) Clone() *Board {
	c := *b
	c.color = append([]Color(nil), b.color...)
	c.next = append([]int32(nil), b.next...)
	c.head = append([]int32(nil), b.head...)
	c.size = append([]int32(nil), b.size...)
	c.pl = append([]int32(nil), b.pl...)
	c.sum = append([]int64(nil), b.sum...)
	c.sumSq = append([]int64(nil), b.sumSq...)
	c.buf = make([]int, 0, len(b.color))
	return &c
}

// CopyFrom makes b equal to o without allocating (same size required).
func (b *Board) CopyFrom(o *Board) {
	copy(b.color, o.color)
	copy(b.next, o.next)
	copy(b.head, o.head)
	copy(b.size, o.size)
	copy(b.pl, o.pl)
	copy(b.sum, o.sum)
	copy(b.sumSq, o.sumSq)
	b.Ko, b.Hash, b.Captures = o.Ko, o.Hash, o.Captures
}

// Pt converts board coordinates (0-based, x from the left, y from the top)
// to a point index.
func (b *Board) Pt(x, y int) int { return (y+1)*b.W + x + 1 }

// XY converts a point index to coordinates.
func (b *Board) XY(p int) (int, int) { return p%b.W - 1, p/b.W - 1 }

// OnBoard reports whether (x, y) is on the board.
func (b *Board) OnBoard(x, y int) bool { return x >= 0 && y >= 0 && x < b.N && y < b.N }

// At returns the colour at (x, y).
func (b *Board) At(x, y int) Color { return b.color[b.Pt(x, y)] }

// C returns the colour at point p.
func (b *Board) C(p int) Color { return b.color[p] }

// Neighbors returns the four neighbour offsets.
func (b *Board) Neighbors() [4]int { return b.nb }

// Libs returns the number of real liberties of the group at p (slow path,
// exact; use InAtari for the fast check).
func (b *Board) Libs(p int) int {
	if b.color[p] != Black && b.color[p] != White {
		return 0
	}
	seen := map[int]bool{}
	h := int(b.head[p])
	s := h
	for {
		for _, d := range b.nb {
			q := s + d
			if b.color[q] == Empty {
				seen[q] = true
			}
		}
		s = int(b.next[s])
		if s == h {
			break
		}
	}
	return len(seen)
}

// InAtari reports whether the group at p has exactly one liberty.
func (b *Board) InAtari(p int) bool {
	h := b.head[p]
	pl := int64(b.pl[h])
	return pl > 0 && pl*b.sumSq[h] == b.sum[h]*b.sum[h]
}

// AtariLib returns the single liberty of a group in atari.
func (b *Board) AtariLib(p int) int {
	h := b.head[p]
	return int(b.sum[h] / int64(b.pl[h]))
}

// GroupSize returns the number of stones in the group at p.
func (b *Board) GroupSize(p int) int { return int(b.size[b.head[p]]) }

// Group appends the stones of the group at p to dst.
func (b *Board) Group(p int, dst []int) []int {
	h := int(b.head[p])
	s := h
	for {
		dst = append(dst, s)
		s = int(b.next[s])
		if s == h {
			return dst
		}
	}
}

// SameGroup reports whether p and q are stones of the same group.
func (b *Board) SameGroup(p, q int) bool {
	return b.color[p] <= White && b.color[p] != Empty && b.color[q] == b.color[p] && b.head[p] == b.head[q]
}

func (b *Board) addLib(h int, p int) {
	b.pl[h]++
	b.sum[h] += int64(p)
	b.sumSq[h] += int64(p) * int64(p)
}

func (b *Board) remLib(h int, p int) {
	b.pl[h]--
	b.sum[h] -= int64(p)
	b.sumSq[h] -= int64(p) * int64(p)
}

// IsSuicide reports whether playing c at the empty point p would leave the
// new group without liberties after captures.
func (b *Board) IsSuicide(p int, c Color) bool {
	for _, d := range b.nb {
		q := p + d
		switch b.color[q] {
		case Empty:
			return false
		case c:
			if !b.InAtari(q) {
				return false
			}
		case c.Opp():
			if b.InAtari(q) {
				return false
			}
		}
	}
	return true
}

// WouldCapture reports whether playing c at p captures something.
func (b *Board) WouldCapture(p int, c Color) bool {
	o := c.Opp()
	for _, d := range b.nb {
		q := p + d
		if b.color[q] == o && b.InAtari(q) {
			return true
		}
	}
	return false
}

// IsLegalSimple checks occupancy, simple ko and (optionally) suicide.
func (b *Board) IsLegalSimple(p int, c Color, allowSuicide bool) error {
	if b.color[p] != Empty {
		if b.color[p] == Border {
			return ErrOutside
		}
		return ErrOccupied
	}
	if p == b.Ko {
		return ErrKo
	}
	if b.IsSuicide(p, c) {
		if !allowSuicide {
			return ErrSuicide
		}
		// a single-stone suicide is pointless and never allowed (it would
		// not change the position, only pass with a gift)
		single := true
		for _, d := range b.nb {
			if b.color[p+d] == c {
				single = false
			}
		}
		if single {
			return ErrSuicide
		}
	}
	return nil
}

// Play puts a stone of colour c at p. It assumes the move is legal
// (see IsLegalSimple). It returns the number of captured stones and appends
// the captured points to *captured when it is not nil.
func (b *Board) Play(p int, c Color, captured *[]int) int {
	o := c.Opp()
	b.color[p] = c
	b.Hash ^= zobrist[c][p]
	b.head[p] = int32(p)
	b.next[p] = int32(p)
	b.size[p] = 1
	b.pl[p], b.sum[p], b.sumSq[p] = 0, 0, 0
	// liberties of the new stone, and the neighbours lose p as a liberty
	for _, d := range b.nb {
		q := p + d
		switch b.color[q] {
		case Empty:
			b.addLib(p, q)
		case Black, White:
			b.remLib(int(b.head[q]), p)
		}
	}
	// merge with friendly groups
	for _, d := range b.nb {
		q := p + d
		if b.color[q] == c && b.head[q] != b.head[p] {
			b.merge(int(b.head[p]), int(b.head[q]))
		}
	}
	// capture enemy groups without liberties
	total := 0
	lastCap := 0
	for _, d := range b.nb {
		q := p + d
		if b.color[q] == o && b.pl[b.head[q]] == 0 {
			lastCap = q
			total += b.remove(q, captured)
		}
	}
	b.Captures[c] += total
	// suicide (only reached when allowed)
	if b.pl[b.head[p]] == 0 {
		n := b.remove(p, captured)
		b.Captures[o] += n
	}
	// simple ko: one stone captured by a single stone that now has one liberty
	if b.Ko != 0 {
		b.Ko = 0
	}
	if total == 1 && b.size[b.head[p]] == 1 && b.color[p] == c && b.InAtari(p) {
		b.Ko = lastCap
	}
	return total
}

// merge joins group b2 into group a (both heads), keeping the larger head.
func (b *Board) merge(a, b2 int) {
	if b.size[a] < b.size[b2] {
		a, b2 = b2, a
	}
	// relabel b2's stones
	s := b2
	for {
		b.head[s] = int32(a)
		s = int(b.next[s])
		if s == b2 {
			break
		}
	}
	// splice the circular lists
	b.next[a], b.next[b2] = b.next[b2], b.next[a]
	b.size[a] += b.size[b2]
	b.pl[a] += b.pl[b2]
	b.sum[a] += b.sum[b2]
	b.sumSq[a] += b.sumSq[b2]
}

// remove takes the group at p off the board and returns its size.
func (b *Board) remove(p int, captured *[]int) int {
	c := b.color[p]
	h := int(b.head[p])
	stones := b.buf[:0]
	s := h
	for {
		stones = append(stones, s)
		s = int(b.next[s])
		if s == h {
			break
		}
	}
	for _, s := range stones {
		b.color[s] = Empty
		b.Hash ^= zobrist[c][s]
	}
	for _, s := range stones {
		for _, d := range b.nb {
			q := s + d
			if col := b.color[q]; col == Black || col == White {
				b.addLib(int(b.head[q]), s)
			}
		}
		if captured != nil {
			*captured = append(*captured, s)
		}
	}
	b.buf = stones[:0]
	return len(stones)
}

// IsEye reports whether p is an empty point that looks like a true eye of
// colour c (all neighbours c, and enough diagonals). Used by playouts so
// that groups are not filled to death.
func (b *Board) IsEye(p int, c Color) bool {
	if b.color[p] != Empty {
		return false
	}
	for _, d := range b.nb {
		if col := b.color[p+d]; col != c && col != Border {
			return false
		}
	}
	bad, border := 0, 0
	w := b.W
	for _, d := range [4]int{-w - 1, -w + 1, w - 1, w + 1} {
		switch b.color[p+d] {
		case c.Opp():
			bad++
		case Border:
			border = 1
		}
	}
	return bad+border < 2
}

// String draws the board (for tests and debugging).
func (b *Board) String() string {
	out := make([]byte, 0, (b.N+1)*b.N*2)
	for y := 0; y < b.N; y++ {
		for x := 0; x < b.N; x++ {
			switch b.At(x, y) {
			case Black:
				out = append(out, 'X')
			case White:
				out = append(out, 'O')
			default:
				out = append(out, '.')
			}
			out = append(out, ' ')
		}
		out[len(out)-1] = '\n'
	}
	return string(out)
}

// Snapshot returns the colours row by row (y*n+x) as bytes 0/1/2.
func (b *Board) Snapshot() []byte {
	s := make([]byte, b.N*b.N)
	for y := 0; y < b.N; y++ {
		for x := 0; x < b.N; x++ {
			s[y*b.N+x] = byte(b.At(x, y))
		}
	}
	return s
}

// zobrist keys for hashing positions; [colour][point] for the largest board.
var zobrist [3][(MaxSize + 2) * (MaxSize + 2)]uint64

// zobristTurn is xored into the hash for "white to play" (situational superko).
var zobristTurn uint64

func init() {
	// splitmix64 with a fixed seed: identical hashes on server and client
	s := uint64(0x9e3779b97f4a7c15)
	next := func() uint64 {
		s += 0x9e3779b97f4a7c15
		z := s
		z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9
		z = (z ^ (z >> 27)) * 0x94d049bb133111eb
		return z ^ (z >> 31)
	}
	for c := 1; c <= 2; c++ {
		for i := range zobrist[c] {
			zobrist[c][i] = next()
		}
	}
	zobristTurn = next()
}
