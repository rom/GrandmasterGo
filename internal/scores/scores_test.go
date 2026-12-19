package scores

import (
	"errors"

	"github.com/rom/grandmastergo/internal/engine"
	"os"
	"path/filepath"
	"testing"
)

// wonGame returns the moves of a short 9x9 game Black wins by walls:
// Black takes column e, White column h, then both pass.
func wonGame() string {
	var ms []engine.Move
	for y := 0; y < 9; y++ {
		ms = append(ms, engine.Move{Color: engine.Black, X: 4, Y: y}, engine.Move{Color: engine.White, X: 7, Y: y})
	}
	ms = append(ms, engine.Move{Color: engine.Black, Pass: true}, engine.Move{Color: engine.White, Pass: true})
	return engine.MoveString(ms)
}

func pointsFor(t testing.TB, rules string, difficulty string) int64 {
	g, err := engine.NewGame(engine.Setup{Size: 9, Rules: engine.Presets[rules]})
	if err != nil {
		t.Fatal(err)
	}
	ms, _ := engine.ParseMoves(wonGame(), 9, engine.Black)
	g, err = engine.Replay(g.Setup, ms)
	if err != nil {
		t.Fatal(err)
	}
	sc := g.Score(nil)
	p, err := engine.Points(engine.PointsInput{Difficulty: difficulty, Size: 9, PlayerColor: engine.Black, Margin: sc.Margin})
	if err != nil {
		t.Fatal(err)
	}
	return p
}

func sub(t testing.TB, name string, difficulty string) Submission {
	return Submission{Name: name, Score: pointsFor(t, "japanese", difficulty), Difficulty: difficulty, Size: 9,
		Rules: engine.Presets["japanese"], PlayerColor: "B", Moves: wonGame(), Seconds: 300}
}

func TestCleanName(t *testing.T) {
	good := map[string]string{"  Ann  ": "Ann", "a  b": "a b", "Zoë_1.x": "Zoë_1.x"}
	for in, want := range good {
		got, err := CleanName(in)
		if err != nil || got != want {
			t.Errorf("CleanName(%q) = %q, %v", in, got, err)
		}
	}
	for _, bad := range []string{"", "   ", "<script>", "abcdefghijklmnopq"} {
		if _, err := CleanName(bad); !errors.Is(err, ErrInvalid) {
			t.Errorf("CleanName(%q) accepted", bad)
		}
	}
}

func TestValidate(t *testing.T) {
	s := sub(t, "A", "normal")
	e, err := s.Validate()
	if err != nil {
		t.Fatal(err)
	}
	if e.Result != "B+20.5" || e.Rules != "japanese" || e.Score != s.Score {
		t.Fatalf("entry %+v", e)
	}
	mut := map[string]func(*Submission){
		"difficulty": func(s *Submission) { s.Difficulty = "x" },
		"score":      func(s *Submission) { s.Score++ },
		"lost":       func(s *Submission) { s.PlayerColor = "W" },
		"unfinished": func(s *Submission) { s.Moves = s.Moves[:len(s.Moves)-2] },
		"illegal":    func(s *Submission) { s.Moves = "ea ea " + s.Moves },
		"size":       func(s *Submission) { s.Size = 40 },
		"komi":       func(s *Submission) { s.Rules.Komi = 0.3 },
		"name":       func(s *Submission) { s.Name = "<b>" },
		"short":      func(s *Submission) { s.Moves = "ea ha - -" },
		"color":      func(s *Submission) { s.PlayerColor = "X" },
	}
	for name, m := range mut {
		b := sub(t, "A", "normal")
		m(&b)
		if _, err := b.Validate(); err == nil {
			t.Errorf("%s: accepted", name)
		}
	}
	// a modified preset is stored as "custom"
	c := sub(t, "C", "normal")
	c.Rules.Komi = 5.5
	c.Score = 0
	if _, err := c.Validate(); err == nil {
		t.Error("score mismatch for custom komi accepted")
	}
}

func TestStoreRankingAndPersistence(t *testing.T) {
	dir := t.TempDir()
	st, err := Open(dir, 3)
	if err != nil {
		t.Fatal(err)
	}
	for i, d := range []string{"easy", "insane", "hard", "super-easy", "super-hard"} {
		if _, _, err := st.Add(sub(t, string(rune('A'+i)), d)); err != nil {
			t.Fatal(err)
		}
	}
	all := st.Top("all")
	if len(all) != 3 || all[0].Difficulty != "insane" || all[1].Difficulty != "super-hard" || all[2].Difficulty != "hard" {
		t.Fatalf("unexpected top: %+v", all)
	}
	if got := st.Top("easy"); len(got) != 1 {
		t.Fatalf("easy table: %+v", got)
	}
	st2, err := Open(dir, 3)
	if err != nil {
		t.Fatal(err)
	}
	if got := st2.Top("all"); len(got) != 3 || got[0].Difficulty != "insane" {
		t.Fatalf("not persisted: %+v", got)
	}
}

func TestCorruptFileIsSetAside(t *testing.T) {
	dir := t.TempDir()
	os.WriteFile(filepath.Join(dir, "scores.json"), []byte("{nope"), 0o600)
	st, err := Open(dir, 10)
	if err != nil {
		t.Fatal(err)
	}
	if len(st.Top("all")) != 0 {
		t.Fatal("expected empty store")
	}
}
