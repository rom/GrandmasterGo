package engine

import (
	"fmt"
	"math"
	"sort"
	"strings"
)

// Scoring systems.
const (
	// ScoreTerritory: empty points surrounded plus prisoners (Japanese, Korean).
	ScoreTerritory = "territory"
	// ScoreArea: stones on the board plus surrounded empty points (Chinese, AGA, NZ, Ing, Tromp-Taylor).
	ScoreArea = "area"
	// ScoreStones: only stones on the board count (ancient stone scoring).
	ScoreStones = "stones"
)

// Ko rules.
const (
	KoSimple      = "simple"      // only the immediate recapture is forbidden
	KoPositional  = "positional"  // no whole-board position may repeat
	KoSituational = "situational" // no position may repeat with the same player to move
)

// Rules describes a rule set.
type Rules struct {
	ID      string  `json:"id"`
	Scoring string  `json:"scoring"`
	Ko      string  `json:"ko"`
	Suicide bool    `json:"suicide"`
	Komi    float64 `json:"komi"`
	// HandicapComp is the compensation white gets per handicap stone in
	// area scoring: "none", "n" (Chinese, Ing) or "n-1" (AGA).
	HandicapComp string `json:"handicapComp"`
	// FreeHandicap is informational (we place handicap stones on the fixed points).
	FreeHandicap bool `json:"freeHandicap"`
}

// Presets are the predefined rule sets, by id.
var Presets = map[string]Rules{
	"japanese":     {ID: "japanese", Scoring: ScoreTerritory, Ko: KoSimple, Komi: 6.5, HandicapComp: "none"},
	"korean":       {ID: "korean", Scoring: ScoreTerritory, Ko: KoSimple, Komi: 6.5, HandicapComp: "none"},
	"chinese":      {ID: "chinese", Scoring: ScoreArea, Ko: KoPositional, Komi: 7.5, HandicapComp: "n", FreeHandicap: true},
	"aga":          {ID: "aga", Scoring: ScoreArea, Ko: KoSituational, Komi: 7.5, HandicapComp: "n-1"},
	"new-zealand":  {ID: "new-zealand", Scoring: ScoreArea, Ko: KoSituational, Suicide: true, Komi: 7, HandicapComp: "none", FreeHandicap: true},
	"ing":          {ID: "ing", Scoring: ScoreArea, Ko: KoSituational, Suicide: true, Komi: 8, HandicapComp: "n", FreeHandicap: true},
	"tromp-taylor": {ID: "tromp-taylor", Scoring: ScoreArea, Ko: KoPositional, Suicide: true, Komi: 7.5, HandicapComp: "none"},
	"stones":       {ID: "stones", Scoring: ScoreStones, Ko: KoPositional, Komi: 0, HandicapComp: "none"},
}

// PresetIDs lists the presets in display order.
var PresetIDs = []string{"japanese", "chinese", "korean", "aga", "new-zealand", "ing", "tromp-taylor", "stones"}

// Validate checks a rule set.
func (r *Rules) Validate() error {
	switch r.Scoring {
	case ScoreTerritory, ScoreArea, ScoreStones:
	default:
		return fmt.Errorf("unknown scoring %q", r.Scoring)
	}
	switch r.Ko {
	case KoSimple, KoPositional, KoSituational:
	default:
		return fmt.Errorf("unknown ko rule %q", r.Ko)
	}
	switch r.HandicapComp {
	case "", "none", "n", "n-1":
	default:
		return fmt.Errorf("unknown handicap compensation %q", r.HandicapComp)
	}
	if math.IsNaN(r.Komi) || r.Komi < -50 || r.Komi > 50 || math.Mod(r.Komi*2, 1) != 0 {
		return fmt.Errorf("komi %v must be a multiple of 0.5 within -50..50", r.Komi)
	}
	return nil
}

// RulesFor returns the preset with optional overrides; id "custom" starts
// from the Japanese preset.
func RulesFor(id string) (Rules, bool) {
	r, ok := Presets[id]
	return r, ok
}

// HandicapPoints returns the fixed handicap stone positions for n stones on
// a board of the given size (traditional placement: corners, sides, centre).
func HandicapPoints(size, n int) [][2]int {
	if n < 2 || size < 7 {
		return nil
	}
	e := 3 // distance of the star points from the edge
	if size < 13 {
		e = 2
	}
	lo, hi, mid := e, size-1-e, size/2
	odd := size%2 == 1
	maxStones := 4
	if odd {
		maxStones = 9
	}
	if n > maxStones {
		n = maxStones
	}
	// order: (upper right, lower left), lower right, upper left, centre,
	// sides; like the traditional diagrams
	corners := [][2]int{{hi, lo}, {lo, hi}, {hi, hi}, {lo, lo}}
	var pts [][2]int
	pts = append(pts, corners[:min(n, 4)]...)
	if n <= 4 {
		return pts
	}
	centre := [2]int{mid, mid}
	sides := [][2]int{{lo, mid}, {hi, mid}, {mid, lo}, {mid, hi}}
	switch n {
	case 5:
		pts = append(pts, centre)
	case 6:
		pts = append(pts, sides[:2]...)
	case 7:
		pts = append(pts, sides[:2]...)
		pts = append(pts, centre)
	case 8:
		pts = append(pts, sides...)
	case 9:
		pts = append(pts, sides...)
		pts = append(pts, centre)
	}
	return pts
}

// MaxHandicap returns the largest supported fixed handicap for a size.
func MaxHandicap(size int) int {
	switch {
	case size < 7:
		return 0
	case size%2 == 1:
		return 9
	default:
		return 4
	}
}

// StarPoints returns the hoshi for drawing (same convention as the client).
func StarPoints(size int) [][2]int {
	if size < 7 {
		if size%2 == 1 {
			return [][2]int{{size / 2, size / 2}}
		}
		return nil
	}
	e := 3
	if size < 13 {
		e = 2
	}
	lo, hi, mid := e, size-1-e, size/2
	pts := [][2]int{{lo, lo}, {hi, lo}, {lo, hi}, {hi, hi}}
	if size%2 == 1 {
		pts = append(pts, [2]int{mid, mid})
		if size >= 13 {
			pts = append(pts, [2]int{lo, mid}, [2]int{hi, mid}, [2]int{mid, lo}, [2]int{mid, hi})
		}
	}
	sort.Slice(pts, func(i, j int) bool { return pts[i][1]*size+pts[i][0] < pts[j][1]*size+pts[j][0] })
	return pts
}

// Coordinate helpers --------------------------------------------------------

const sgfLetters = "abcdefghijklmnopqrstuvwxyz"

// SGFCoord returns the two-letter SGF coordinate of (x, y).
func SGFCoord(x, y int) string { return string([]byte{sgfLetters[x], sgfLetters[y]}) }

// ParseSGFCoord parses "pd"; "" or "tt" (on boards ≤ 19) is a pass.
func ParseSGFCoord(s string, size int) (x, y int, pass bool, err error) {
	if s == "" || (s == "tt" && size <= 19) {
		return 0, 0, true, nil
	}
	if len(s) != 2 {
		return 0, 0, false, fmt.Errorf("bad coordinate %q", s)
	}
	x = strings.IndexByte(sgfLetters, s[0])
	y = strings.IndexByte(sgfLetters, s[1])
	if x < 0 || y < 0 || x >= size || y >= size {
		return 0, 0, false, fmt.Errorf("coordinate %q outside the board", s)
	}
	return x, y, false, nil
}

// GTPCoord returns a human coordinate like "D4" (no I, rows counted from the bottom).
func GTPCoord(x, y, size int) string {
	letters := "ABCDEFGHJKLMNOPQRSTUVWXYZ"
	return fmt.Sprintf("%c%d", letters[x], size-y)
}
