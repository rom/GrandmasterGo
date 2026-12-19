package engine

import (
	"fmt"
	"math"
)

// Points for the top-10 lists. The client computes the same number through
// the WebAssembly build of this package and the server recomputes it from
// the replayed game, so both always agree.

// LevelWeight is the base value of beating each difficulty.
var LevelWeight = map[string]float64{
	"super-easy": 1, "easy": 2, "normal": 4, "hard": 7, "super-hard": 11, "insane": 16,
}

// PointsInput describes a won game against the AI.
type PointsInput struct {
	Difficulty  string  `json:"difficulty"`
	Size        int     `json:"size"`
	Handicap    int     `json:"handicap"`
	PlayerColor Color   `json:"playerColor"`
	Margin      float64 `json:"margin"` // ignored when Resign
	Resign      bool    `json:"resign"` // the AI resigned
	Moves       int     `json:"moves"`
}

// Points returns the score of a won game (0 when the input is not a win).
func Points(in PointsInput) (int64, error) {
	w, ok := LevelWeight[in.Difficulty]
	if !ok {
		return 0, fmt.Errorf("unknown difficulty %q", in.Difficulty)
	}
	if in.Size < MinSize || in.Size > MaxSize {
		return 0, fmt.Errorf("size out of range")
	}
	margin := in.Margin
	if in.Resign {
		margin = 30
	}
	if margin <= 0 {
		return 0, nil
	}
	margin = math.Min(margin, 120)
	base := 1000*w + margin*10*w
	area := float64(in.Size*in.Size) / 361
	sizeF := 0.35 + 0.65*area
	h := float64(in.Handicap)
	hcF := 1.0
	if in.PlayerColor == Black && h >= 2 {
		hcF = 1 / (1 + 0.25*h) // the player received stones
	} else if in.PlayerColor == White {
		hcF = 1.05 + 0.2*h // the player gave stones (or took white)
	}
	return int64(math.Round(base * sizeF * hcF)), nil
}
