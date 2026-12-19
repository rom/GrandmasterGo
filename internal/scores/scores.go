// Package scores keeps the Grandmaster Go top-10 lists, one per difficulty, in
// a JSON file that is replaced atomically on every change.
package scores

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/rom/grandmastergo/internal/engine"
)

// Entry is one top-list line.
type Entry struct {
	Name       string    `json:"name"`
	Score      int64     `json:"score"`
	Difficulty string    `json:"difficulty"`
	Size       int       `json:"size"`
	Rules      string    `json:"rules"`
	Handicap   int       `json:"handicap"`
	Color      string    `json:"color"`  // the player's colour, "B" or "W"
	Result     string    `json:"result"` // SGF result, e.g. "B+12.5" or "W+R"
	Moves      int       `json:"moves"`
	Seconds    int       `json:"seconds"`
	Date       time.Time `json:"date"`
}

// Submission is what the client posts after beating the AI. The server
// replays the whole game with the same engine and recomputes the score.
type Submission struct {
	Name        string       `json:"name"`
	Score       int64        `json:"score"`
	Difficulty  string       `json:"difficulty"`
	Size        int          `json:"size"`
	Rules       engine.Rules `json:"rules"`
	Handicap    int          `json:"handicap"`
	PlayerColor string       `json:"playerColor"`
	Moves       string       `json:"moves"`
	Dead        []int        `json:"dead"`
	Seconds     int          `json:"seconds"`
}

// ErrInvalid wraps validation errors (HTTP 400).
var ErrInvalid = errors.New("invalid submission")

var multipliers = engine.LevelWeight

// CleanName normalises a player name: letters, digits, spaces, - _ . only,
// 1-16 characters, whitespace collapsed.
func CleanName(s string) (string, error) {
	var b strings.Builder
	space := false
	for _, r := range strings.TrimSpace(s) {
		switch {
		case unicode.IsLetter(r) || unicode.IsDigit(r) || r == '-' || r == '_' || r == '.':
			b.WriteRune(r)
			space = false
		case unicode.IsSpace(r):
			if !space {
				b.WriteRune(' ')
				space = true
			}
		default:
			return "", fmt.Errorf("%w: name may only contain letters, digits, spaces, - _ .", ErrInvalid)
		}
	}
	name := strings.TrimSpace(b.String())
	if n := utf8.RuneCountInString(name); n < 1 || n > 16 {
		return "", fmt.Errorf("%w: name must be 1-16 characters", ErrInvalid)
	}
	return name, nil
}

// Validate checks a submission and replays the game. It returns the entry
// to store.
func (s *Submission) Validate() (Entry, error) {
	var e Entry
	name, err := CleanName(s.Name)
	if err != nil {
		return e, err
	}
	s.Name = name
	if _, ok := multipliers[s.Difficulty]; !ok {
		return e, fmt.Errorf("%w: unknown difficulty", ErrInvalid)
	}
	if s.Size < engine.MinSize || s.Size > engine.MaxSize {
		return e, fmt.Errorf("%w: board size out of range", ErrInvalid)
	}
	if err := s.Rules.Validate(); err != nil {
		return e, fmt.Errorf("%w: rules: %v", ErrInvalid, err)
	}
	player := engine.Black
	switch s.PlayerColor {
	case "B":
	case "W":
		player = engine.White
	default:
		return e, fmt.Errorf("%w: playerColor must be B or W", ErrInvalid)
	}
	if s.Seconds < 0 || s.Seconds > 30*24*3600 {
		return e, fmt.Errorf("%w: implausible duration", ErrInvalid)
	}
	if len(s.Dead) > s.Size*s.Size {
		return e, fmt.Errorf("%w: too many dead stones", ErrInvalid)
	}
	first := engine.Black
	if s.Handicap >= 2 {
		first = engine.White
	}
	moves, err := engine.ParseMoves(s.Moves, s.Size, first)
	if err != nil {
		return e, fmt.Errorf("%w: moves: %v", ErrInvalid, err)
	}
	if len(moves) > s.Size*s.Size*4 {
		return e, fmt.Errorf("%w: too many moves", ErrInvalid)
	}
	setup := engine.Setup{Size: s.Size, Rules: s.Rules, Handicap: s.Handicap}
	g, err := engine.Replay(setup, moves)
	if err != nil {
		return e, fmt.Errorf("%w: %v", ErrInvalid, err)
	}
	if !g.Over {
		return e, fmt.Errorf("%w: the game is not finished", ErrInvalid)
	}
	played := 0
	for _, m := range moves {
		if !m.Pass && !m.Resign {
			played++
		}
	}
	in := engine.PointsInput{Difficulty: s.Difficulty, Size: s.Size, Handicap: g.Setup.Handicap, PlayerColor: player, Moves: len(moves)}
	result := ""
	if g.Resign {
		if g.Winner != player {
			return e, fmt.Errorf("%w: only won games enter the list", ErrInvalid)
		}
		if played < max(10, s.Size*s.Size/8) {
			return e, fmt.Errorf("%w: the game is too short", ErrInvalid)
		}
		in.Resign = true
		result = g.ResultString(nil)
	} else {
		sc := g.Score(s.Dead)
		if sc.Winner != player {
			return e, fmt.Errorf("%w: only won games enter the list", ErrInvalid)
		}
		if played < max(6, s.Size*s.Size/10) {
			return e, fmt.Errorf("%w: the game is too short", ErrInvalid)
		}
		in.Margin = sc.Margin
		result = sc.Result
	}
	pts, err := engine.Points(in)
	if err != nil {
		return e, fmt.Errorf("%w: %v", ErrInvalid, err)
	}
	if pts != s.Score {
		return e, fmt.Errorf("%w: score %d does not match the game (%d)", ErrInvalid, s.Score, pts)
	}
	rulesID := s.Rules.ID
	if _, ok := engine.Presets[rulesID]; !ok || engine.Presets[rulesID] != s.Rules {
		rulesID = "custom"
	}
	return Entry{Name: s.Name, Score: pts, Difficulty: s.Difficulty, Size: s.Size, Rules: rulesID,
		Handicap: g.Setup.Handicap, Color: s.PlayerColor, Result: result, Moves: len(moves), Seconds: s.Seconds}, nil
}

type fileFormat struct {
	Version int                `json:"version"`
	Tables  map[string][]Entry `json:"tables"`
}

// Store is a concurrency-safe set of top lists.
type Store struct {
	mu     sync.RWMutex
	path   string
	max    int
	tables map[string][]Entry
	now    func() time.Time
}

// Open loads (or creates) the store in dir.
func Open(dir string, maxEntries int) (*Store, error) {
	if err := os.MkdirAll(dir, 0o750); err != nil {
		return nil, err
	}
	s := &Store{path: filepath.Join(dir, "scores.json"), max: maxEntries, tables: map[string][]Entry{}, now: time.Now}
	b, err := os.ReadFile(s.path)
	switch {
	case errors.Is(err, os.ErrNotExist):
		return s, nil
	case err != nil:
		return nil, err
	}
	var f fileFormat
	if err := json.Unmarshal(b, &f); err != nil {
		// Keep the broken file for inspection and start empty.
		_ = os.Rename(s.path, s.path+".corrupt-"+time.Now().Format("20060102-150405"))
		return s, nil
	}
	for d, list := range f.Tables {
		if _, ok := multipliers[d]; ok {
			s.tables[d] = trim(list, maxEntries)
		}
	}
	return s, nil
}

func trim(list []Entry, n int) []Entry {
	sort.SliceStable(list, func(i, j int) bool { return better(list[i], list[j]) })
	if len(list) > n {
		list = list[:n]
	}
	return list
}

func better(a, b Entry) bool {
	if a.Score != b.Score {
		return a.Score > b.Score
	}
	if a.Size != b.Size {
		return a.Size > b.Size
	}
	return a.Date.Before(b.Date)
}

// Add stores a validated submission and returns its 1-based rank in its
// difficulty table (0 = did not make the list).
func (s *Store) Add(sub Submission) (int, Entry, error) {
	e, err := sub.Validate()
	if err != nil {
		return 0, Entry{}, err
	}
	e.Date = s.now().UTC().Truncate(time.Second)
	s.mu.Lock()
	defer s.mu.Unlock()
	list := trim(append(append([]Entry(nil), s.tables[sub.Difficulty]...), e), s.max)
	rank := 0
	for i, x := range list {
		if x == e {
			rank = i + 1
			break
		}
	}
	if rank == 0 {
		return 0, e, nil
	}
	old := s.tables[sub.Difficulty]
	s.tables[sub.Difficulty] = list
	if err := s.saveLocked(); err != nil {
		s.tables[sub.Difficulty] = old
		return 0, e, err
	}
	return rank, e, nil
}

// Top returns the best entries of one difficulty, or of all of them merged
// when difficulty is "all" or "".
func (s *Store) Top(difficulty string) []Entry {
	s.mu.RLock()
	defer s.mu.RUnlock()
	var out []Entry
	if difficulty == "" || difficulty == "all" {
		for _, l := range s.tables {
			out = append(out, l...)
		}
	} else {
		out = append(out, s.tables[difficulty]...)
	}
	out = trim(out, s.max)
	if out == nil {
		out = []Entry{}
	}
	return out
}

// Tables returns a copy of all tables (every difficulty present).
func (s *Store) Tables() map[string][]Entry {
	s.mu.RLock()
	defer s.mu.RUnlock()
	out := map[string][]Entry{}
	for d := range multipliers {
		out[d] = append([]Entry{}, s.tables[d]...)
	}
	return out
}

// KnownDifficulty reports whether d names a difficulty (or "all").
func KnownDifficulty(d string) bool {
	_, ok := multipliers[d]
	return ok || d == "all" || d == ""
}

func (s *Store) saveLocked() error {
	b, err := json.MarshalIndent(fileFormat{Version: 1, Tables: s.tables}, "", "  ")
	if err != nil {
		return err
	}
	tmp, err := os.CreateTemp(filepath.Dir(s.path), ".scores-*.json")
	if err != nil {
		return err
	}
	if _, err := tmp.Write(b); err != nil {
		tmp.Close()
		os.Remove(tmp.Name())
		return err
	}
	if err := tmp.Sync(); err != nil {
		tmp.Close()
		os.Remove(tmp.Name())
		return err
	}
	if err := tmp.Close(); err != nil {
		os.Remove(tmp.Name())
		return err
	}
	if err := os.Chmod(tmp.Name(), 0o640); err != nil {
		os.Remove(tmp.Name())
		return err
	}
	return os.Rename(tmp.Name(), s.path)
}
