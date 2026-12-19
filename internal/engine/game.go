package engine

import (
	"errors"
	"fmt"
	"strings"
)

// Move is one move of a game record.
type Move struct {
	Color  Color `json:"c"`
	X      int   `json:"x"`
	Y      int   `json:"y"`
	Pass   bool  `json:"pass,omitempty"`
	Resign bool  `json:"resign,omitempty"`
}

// Setup describes a new game.
type Setup struct {
	Size     int   `json:"size"`
	Rules    Rules `json:"rules"`
	Handicap int   `json:"handicap"`
}

// Game is a game in progress: the board plus everything the rules need to
// remember (history for superko, passes, captures, result).
type Game struct {
	Setup   Setup
	Board   *Board
	ToPlay  Color
	Moves   []Move
	Passes  int // consecutive passes
	Over    bool
	Winner  Color // set on resignation (or by Finish)
	Resign  bool
	history map[uint64]bool // positional (or situational) hashes seen
	// LastCaptured are the points captured by the last move (padded indices).
	LastCaptured []int
}

// NewGame starts a game. Handicap stones are placed for Black, and White
// moves first when there is a handicap.
func NewGame(s Setup) (*Game, error) {
	if s.Size < MinSize || s.Size > MaxSize {
		return nil, fmt.Errorf("board size %d out of range %d-%d", s.Size, MinSize, MaxSize)
	}
	if err := s.Rules.Validate(); err != nil {
		return nil, err
	}
	if s.Handicap == 1 {
		s.Handicap = 0 // a "one stone" handicap is an even game without komi
	}
	if s.Handicap < 0 || s.Handicap > MaxHandicap(s.Size) {
		return nil, fmt.Errorf("handicap %d not possible on %dx%d (max %d)", s.Handicap, s.Size, s.Size, MaxHandicap(s.Size))
	}
	g := &Game{Setup: s, Board: NewBoard(s.Size), ToPlay: Black, history: map[uint64]bool{}}
	for _, p := range HandicapPoints(s.Size, s.Handicap) {
		g.Board.Play(g.Board.Pt(p[0], p[1]), Black, nil)
	}
	if s.Handicap >= 2 {
		g.ToPlay = White
	}
	g.history[g.key(g.Board.Hash, g.ToPlay)] = true
	return g, nil
}

func (g *Game) key(h uint64, toPlay Color) uint64 {
	if g.Setup.Rules.Ko == KoSituational && toPlay == White {
		return h ^ zobristTurn
	}
	return h
}

// Size returns the board size.
func (g *Game) Size() int { return g.Board.N }

// Check reports whether c may play at (x, y) now, without playing.
func (g *Game) Check(x, y int, c Color) error {
	if g.Over {
		return ErrOver
	}
	b := g.Board
	if !b.OnBoard(x, y) {
		return ErrOutside
	}
	p := b.Pt(x, y)
	if err := b.IsLegalSimple(p, c, g.Setup.Rules.Suicide); err != nil {
		if err == ErrKo && g.Setup.Rules.Ko != KoSimple {
			// superko variants decide on their own below
		} else {
			return err
		}
	}
	if g.Setup.Rules.Ko == KoSimple {
		return nil
	}
	tmp := b.Clone()
	tmp.Ko = 0
	tmp.Play(p, c, nil)
	if g.history[g.key(tmp.Hash, c.Opp())] {
		if b.Ko == p {
			return ErrKo
		}
		return ErrSuperko
	}
	return nil
}

// Play plays a stone for the player to move.
func (g *Game) Play(x, y int) error {
	c := g.ToPlay
	if err := g.Check(x, y, c); err != nil {
		return err
	}
	b := g.Board
	p := b.Pt(x, y)
	if g.Setup.Rules.Ko != KoSimple {
		b.Ko = 0 // superko is checked against the history instead
	}
	g.LastCaptured = g.LastCaptured[:0]
	b.Play(p, c, &g.LastCaptured)
	g.Moves = append(g.Moves, Move{Color: c, X: x, Y: y})
	g.Passes = 0
	g.ToPlay = c.Opp()
	g.history[g.key(b.Hash, g.ToPlay)] = true
	return nil
}

// Pass passes for the player to move. Two consecutive passes end the game.
func (g *Game) Pass() error {
	if g.Over {
		return ErrOver
	}
	g.Moves = append(g.Moves, Move{Color: g.ToPlay, Pass: true})
	g.Board.Ko = 0
	g.LastCaptured = g.LastCaptured[:0]
	g.Passes++
	g.ToPlay = g.ToPlay.Opp()
	if g.Setup.Rules.Ko == KoSituational {
		g.history[g.key(g.Board.Hash, g.ToPlay)] = true
	}
	if g.Passes >= 2 {
		g.Over = true
	}
	return nil
}

// ResignBy ends the game; c resigns.
func (g *Game) ResignBy(c Color) error {
	if g.Over {
		return ErrOver
	}
	g.Moves = append(g.Moves, Move{Color: c, Resign: true})
	g.Over, g.Resign, g.Winner = true, true, c.Opp()
	return nil
}

// Replay rebuilds a game from a setup and moves; it fails on the first
// illegal move.
func Replay(s Setup, moves []Move) (*Game, error) {
	g, err := NewGame(s)
	if err != nil {
		return nil, err
	}
	for i, m := range moves {
		if m.Color != g.ToPlay && !m.Resign {
			return nil, fmt.Errorf("move %d: %s to play, got %s", i+1, g.ToPlay, m.Color)
		}
		switch {
		case m.Resign:
			err = g.ResignBy(m.Color)
		case m.Pass:
			err = g.Pass()
		default:
			err = g.Play(m.X, m.Y)
		}
		if err != nil {
			return nil, fmt.Errorf("move %d (%s): %w", i+1, describe(m, s.Size), err)
		}
	}
	return g, nil
}

// Undo takes back n moves (by replaying the rest).
func (g *Game) Undo(n int) error {
	if n <= 0 {
		return nil
	}
	if n > len(g.Moves) {
		return errors.New("nothing to undo")
	}
	ng, err := Replay(g.Setup, g.Moves[:len(g.Moves)-n])
	if err != nil {
		return err
	}
	*g = *ng
	return nil
}

func describe(m Move, size int) string {
	switch {
	case m.Resign:
		return m.Color.String() + " resigns"
	case m.Pass:
		return m.Color.String() + " pass"
	}
	return m.Color.String() + " " + GTPCoord(m.X, m.Y, size)
}

// MoveString encodes moves compactly as SGF coordinates separated by
// spaces: "pd dp tt …" ("" for a pass is written as "-", a resignation as "R").
func MoveString(moves []Move) string {
	parts := make([]string, len(moves))
	for i, m := range moves {
		switch {
		case m.Resign:
			parts[i] = "R"
		case m.Pass:
			parts[i] = "-"
		default:
			parts[i] = SGFCoord(m.X, m.Y)
		}
	}
	return strings.Join(parts, " ")
}

// ParseMoves decodes MoveString output; colours alternate starting with first.
func ParseMoves(s string, size int, first Color) ([]Move, error) {
	var out []Move
	c := first
	for _, f := range strings.Fields(s) {
		switch f {
		case "R":
			out = append(out, Move{Color: c, Resign: true})
		case "-":
			out = append(out, Move{Color: c, Pass: true})
		default:
			x, y, pass, err := ParseSGFCoord(f, size)
			if err != nil {
				return nil, err
			}
			out = append(out, Move{Color: c, X: x, Y: y, Pass: pass})
		}
		c = c.Opp()
	}
	return out, nil
}

// SGF returns the game record in Smart Game Format.
func (g *Game) SGF(black, white, result string) string {
	var sb strings.Builder
	r := g.Setup.Rules
	ruleName := map[string]string{"japanese": "Japanese", "korean": "Korean", "chinese": "Chinese", "aga": "AGA",
		"new-zealand": "NZ", "ing": "Ing", "tromp-taylor": "Tromp-Taylor", "stones": "Stone scoring"}[r.ID]
	if ruleName == "" {
		ruleName = "Custom"
	}
	fmt.Fprintf(&sb, "(;GM[1]FF[4]CA[UTF-8]AP[Grandmaster Go]SZ[%d]KM[%g]RU[%s]", g.Size(), r.Komi, ruleName)
	if black != "" {
		fmt.Fprintf(&sb, "PB[%s]", sgfEscape(black))
	}
	if white != "" {
		fmt.Fprintf(&sb, "PW[%s]", sgfEscape(white))
	}
	if result != "" {
		fmt.Fprintf(&sb, "RE[%s]", sgfEscape(result))
	}
	if h := g.Setup.Handicap; h >= 2 {
		fmt.Fprintf(&sb, "HA[%d]AB", h)
		for _, p := range HandicapPoints(g.Size(), h) {
			fmt.Fprintf(&sb, "[%s]", SGFCoord(p[0], p[1]))
		}
	}
	for _, m := range g.Moves {
		if m.Resign {
			continue
		}
		if m.Pass {
			fmt.Fprintf(&sb, ";%s[]", m.Color)
		} else {
			fmt.Fprintf(&sb, ";%s[%s]", m.Color, SGFCoord(m.X, m.Y))
		}
	}
	sb.WriteString(")\n")
	return sb.String()
}

func sgfEscape(s string) string {
	return strings.NewReplacer(`\`, `\\`, `]`, `\]`).Replace(s)
}
