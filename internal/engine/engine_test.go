package engine

import (
	"strings"
	"testing"
	"time"
)

// setup builds a game from an ASCII diagram (X black, O white) by placing
// stones directly, then sets the player to move.
func fromDiagram(t *testing.T, rules string, diagram string, toPlay Color) *Game {
	t.Helper()
	rows := strings.Fields(strings.ReplaceAll(diagram, " ", ""))
	r := Presets[rules]
	g, err := NewGame(Setup{Size: len(rows), Rules: r})
	if err != nil {
		t.Fatal(err)
	}
	for y, row := range rows {
		for x, ch := range row {
			switch ch {
			case 'X':
				g.Board.Play(g.Board.Pt(x, y), Black, nil)
			case 'O':
				g.Board.Play(g.Board.Pt(x, y), White, nil)
			}
		}
	}
	g.Board.Captures = [3]int{}
	g.ToPlay = toPlay
	g.history = map[uint64]bool{g.key(g.Board.Hash, toPlay): true}
	return g
}

func TestCaptureAndLiberties(t *testing.T) {
	g := fromDiagram(t, "japanese", `
		.X...
		XO...
		.X...
		.....
		.....`, Black)
	if l := g.Board.Libs(g.Board.Pt(1, 1)); l != 1 {
		t.Fatalf("white libs = %d, want 1", l)
	}
	if !g.Board.InAtari(g.Board.Pt(1, 1)) {
		t.Fatal("white should be in atari")
	}
	if err := g.Play(2, 1); err != nil {
		t.Fatal(err)
	}
	if g.Board.At(1, 1) != Empty || g.Board.Captures[Black] != 1 {
		t.Fatalf("capture failed:\n%s", g.Board)
	}
}

func TestSuicide(t *testing.T) {
	diag := `
		.X...
		X....
		.....
		.....
		.....`
	g := fromDiagram(t, "japanese", diag, White)
	if err := g.Play(0, 0); err != ErrSuicide {
		t.Fatalf("got %v, want suicide", err)
	}
	// multi-stone suicide is allowed under NZ rules, single stone is not
	g = fromDiagram(t, "new-zealand", diag, White)
	if err := g.Play(0, 0); err != ErrSuicide {
		t.Fatalf("single stone suicide: got %v", err)
	}
	g = fromDiagram(t, "new-zealand", `
		O.X..
		XX...
		.....
		.....
		.....`, White)
	if err := g.Play(1, 0); err != nil {
		t.Fatalf("NZ multi-stone suicide should be legal: %v", err)
	}
	if g.Board.At(0, 0) != Empty || g.Board.At(1, 0) != Empty || g.Board.Captures[Black] != 2 {
		t.Fatalf("suicide did not remove the group:\n%s", g.Board)
	}
}

func TestSimpleKo(t *testing.T) {
	g := fromDiagram(t, "japanese", `
		.XO..
		XO.O.
		.XO..
		.....
		.....`, Black)
	if err := g.Play(2, 1); err != nil { // black captures at the ko
		t.Fatal(err)
	}
	if g.Board.At(1, 1) != Empty {
		t.Fatalf("expected capture:\n%s", g.Board)
	}
	if err := g.Play(1, 1); err != ErrKo {
		t.Fatalf("immediate retake: got %v, want ko", err)
	}
	// ko threat elsewhere, answer, then retake is legal
	must(t, g.Play(4, 4))
	must(t, g.Play(4, 3))
	if err := g.Play(1, 1); err != nil {
		t.Fatalf("retake after threat: %v", err)
	}
}

func TestPositionalSuperkoAgreesOnBasicKo(t *testing.T) {
	g := fromDiagram(t, "chinese", `
		.XO..
		XO.O.
		.XO..
		.....
		.....`, Black)
	must(t, g.Play(2, 1))
	if err := g.Play(1, 1); err != ErrKo {
		t.Fatalf("superko must forbid the immediate retake: %v", err)
	}
}

func TestScoringTerritoryVsArea(t *testing.T) {
	diag := `
		.X.O.
		.X.O.
		.X.O.
		.X.O.
		.X.O.`
	// territory: black 5, white 5 (+ komi). area: black 10, white 10
	for _, tc := range []struct {
		rules  string
		b, w   float64
		result string
	}{
		{"japanese", 5, 5 + 6.5, "W+6.5"},
		{"chinese", 10, 10 + 7.5, "W+7.5"},
		{"stones", 5, 5, "0"},
	} {
		g := fromDiagram(t, tc.rules, diag, Black)
		s := g.Score(nil)
		if s.Black != tc.b || s.White != tc.w || s.Result != tc.result {
			t.Errorf("%s: got B %v W %v %s, want B %v W %v %s", tc.rules, s.Black, s.White, s.Result, tc.b, tc.w, tc.result)
		}
	}
}

func TestDeadStonesCountAsPrisoners(t *testing.T) {
	g := fromDiagram(t, "japanese", `
		.X.O.
		.XOO.
		.X.O.
		.X.O.
		.X.O.`, Black)
	// the white stone at (2,1) is alive here (connected); mark a lone stone dead instead
	g2 := fromDiagram(t, "japanese", `
		.X.O.
		OX.O.
		.X.O.
		.X.O.
		.X.O.`, Black)
	s := g2.Score([]int{1*5 + 0})
	if s.BlackPrisoners != 1 || s.BlackTerritory != 5 {
		t.Fatalf("dead stone: prisoners %d territory %d", s.BlackPrisoners, s.BlackTerritory)
	}
	_ = g
}

func TestHandicapPlacement(t *testing.T) {
	g, err := NewGame(Setup{Size: 19, Rules: Presets["japanese"], Handicap: 9})
	if err != nil {
		t.Fatal(err)
	}
	n := 0
	for y := 0; y < 19; y++ {
		for x := 0; x < 19; x++ {
			if g.Board.At(x, y) == Black {
				n++
			}
		}
	}
	if n != 9 || g.ToPlay != White {
		t.Fatalf("handicap stones %d, to play %s", n, g.ToPlay)
	}
	if _, err := NewGame(Setup{Size: 10, Rules: Presets["japanese"], Handicap: 9}); err == nil {
		t.Fatal("9 stones on an even board should fail")
	}
}

func TestReplayAndMoveString(t *testing.T) {
	g, _ := NewGame(Setup{Size: 9, Rules: Presets["chinese"]})
	must(t, g.Play(2, 2))
	must(t, g.Play(6, 6))
	must(t, g.Pass())
	must(t, g.Pass())
	s := MoveString(g.Moves)
	if s != "cc gg - -" {
		t.Fatalf("move string %q", s)
	}
	ms, err := ParseMoves(s, 9, Black)
	if err != nil {
		t.Fatal(err)
	}
	g2, err := Replay(g.Setup, ms)
	if err != nil {
		t.Fatal(err)
	}
	if !g2.Over || g2.Board.Hash != g.Board.Hash {
		t.Fatal("replay differs")
	}
	if !strings.Contains(g.SGF("A", "B", "0"), ";B[cc];W[gg];B[];W[]") {
		t.Fatalf("sgf: %s", g.SGF("A", "B", "0"))
	}
}

func TestIllegalReplayFails(t *testing.T) {
	ms, _ := ParseMoves("cc cc", 9, Black)
	if _, err := Replay(Setup{Size: 9, Rules: Presets["japanese"]}, ms); err == nil {
		t.Fatal("occupied point must fail")
	}
}

func TestBoardInvariants(t *testing.T) {
	// random games: the incremental liberty bookkeeping must agree with a
	// flood fill after every move
	r := newRNG(42)
	pl := newPlayout(9, r)
	for game := 0; game < 30; game++ {
		pl.reset(NewBoard(9))
		c := Black
		last := 0
		for i := 0; i < 200; i++ {
			m := pl.heuristicMove(last, c)
			if m == 0 {
				m = pl.randomMove(c)
			}
			pl.play(m, c)
			last = m
			c = c.Opp()
			b := pl.b
			for _, p := range pl.points {
				if b.color[p] == Black || b.color[p] == White {
					libs := b.Libs(p)
					if libs == 0 {
						t.Fatalf("group without liberties at %d:\n%s", p, b)
					}
					if (libs == 1) != b.InAtari(p) {
						t.Fatalf("atari mismatch at %d (libs %d):\n%s", p, libs, b)
					}
				}
			}
			for _, p := range pl.empties {
				if b.color[p] != Empty {
					t.Fatal("empty list out of sync")
				}
			}
		}
	}
}

func TestAIFindsCapture(t *testing.T) {
	g := fromDiagram(t, "chinese", `
		.........
		..XXXX...
		.XOOOOX..
		.XOXXOX..
		.XOX.XX..
		.........
		.........
		.........
		.........`, Black)
	// the six white stones are in atari; Black should capture at (2,5)... the lib
	th := Think(g, Levels["normal"], 7)
	if th.Move.Pass || th.Move.Resign {
		t.Fatalf("AI passed/resigned: %+v", th.Move)
	}
	b := g.Board
	p := b.Pt(2, 2)
	if !b.InAtari(p) {
		t.Fatal("test setup: white should be in atari")
	}
	lx, ly := b.XY(b.AtariLib(p))
	if th.Move.X != lx || th.Move.Y != ly {
		t.Errorf("AI chose %s, capture is %s (candidates %+v)", GTPCoord(th.Move.X, th.Move.Y, 9), GTPCoord(lx, ly, 9), th.Candidates)
	}
}

func TestAIPlaysWholeGame(t *testing.T) {
	g, _ := NewGame(Setup{Size: 9, Rules: Presets["japanese"]})
	start := time.Now()
	for i := 0; i < 200 && !g.Over; i++ {
		lv := Levels["easy"]
		if g.ToPlay == White {
			lv = Levels["super-easy"]
		}
		th := Think(g, lv, uint64(i+1))
		switch {
		case th.Move.Resign:
			must(t, g.ResignBy(g.ToPlay))
		case th.Move.Pass:
			must(t, g.Pass())
		default:
			if err := g.Play(th.Move.X, th.Move.Y); err != nil {
				t.Fatalf("AI played illegal move %+v: %v\n%s", th.Move, err, g.Board)
			}
		}
	}
	if !g.Over {
		t.Fatalf("game did not end in 200 moves:\n%s", g.Board)
	}
	own := Ownership(g, 200, 1)
	dead := DeadFromOwnership(g.Board, own)
	res := g.ResultString(dead)
	t.Logf("result %s after %d moves in %v\n%s", res, len(g.Moves), time.Since(start), g.Board)
}

func TestPoints(t *testing.T) {
	p, err := Points(PointsInput{Difficulty: "normal", Size: 19, Margin: 10.5, PlayerColor: Black})
	if err != nil || p != 4420 {
		t.Fatalf("points %d %v", p, err)
	}
	if p, _ := Points(PointsInput{Difficulty: "insane", Size: 9, Margin: -1, PlayerColor: Black}); p != 0 {
		t.Fatal("a loss scores 0")
	}
}

func BenchmarkPlayout9(b *testing.B)  { benchPlayout(b, 9) }
func BenchmarkPlayout19(b *testing.B) { benchPlayout(b, 19) }

func benchPlayout(b *testing.B, n int) {
	r := newRNG(1)
	pl := newPlayout(n, r)
	empty := NewBoard(n)
	for i := 0; i < b.N; i++ {
		pl.reset(empty)
		pl.run(Black, 0, n*n*3)
	}
}

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}
