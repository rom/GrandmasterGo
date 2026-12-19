package engine

import (
	"fmt"
	"math"
)

// ScoreResult is a counted game.
type ScoreResult struct {
	Black          float64 `json:"black"`
	White          float64 `json:"white"`
	BlackTerritory int     `json:"blackTerritory"`
	WhiteTerritory int     `json:"whiteTerritory"`
	BlackStones    int     `json:"blackStones"`
	WhiteStones    int     `json:"whiteStones"`
	// BlackPrisoners are the stones Black took: captures plus dead white stones.
	BlackPrisoners int     `json:"blackPrisoners"`
	WhitePrisoners int     `json:"whitePrisoners"`
	Komi           float64 `json:"komi"`
	HandicapComp   float64 `json:"handicapComp"`
	Scoring        string  `json:"scoring"`
	// Owner per point (y*n+x): 0 neutral, 1 Black, 2 White (territory and living stones).
	Owner []int8 `json:"owner"`
	// Territory per point: 1/2 for counted territory only (what the board shows as squares).
	Territory []int8  `json:"territory"`
	Dead      []int8  `json:"dead"`
	Winner    Color   `json:"winner"`
	Margin    float64 `json:"margin"`
	Result    string  `json:"result"`
}

// Score counts the game with the given dead stones (indices y*n+x). Dead
// stones are removed and added to the prisoners of their opponent.
func (g *Game) Score(dead []int) ScoreResult {
	b := g.Board
	n := b.N
	r := ScoreResult{Komi: g.Setup.Rules.Komi, Scoring: g.Setup.Rules.Scoring,
		Owner: make([]int8, n*n), Territory: make([]int8, n*n), Dead: make([]int8, n*n)}
	col := make([]Color, n*n)
	for y := 0; y < n; y++ {
		for x := 0; x < n; x++ {
			col[y*n+x] = b.At(x, y)
		}
	}
	r.BlackPrisoners = b.Captures[Black]
	r.WhitePrisoners = b.Captures[White]
	for _, i := range dead {
		if i < 0 || i >= n*n || col[i] == Empty {
			continue
		}
		if r.Dead[i] == 1 {
			continue
		}
		r.Dead[i] = 1
		if col[i] == Black {
			r.WhitePrisoners++
		} else {
			r.BlackPrisoners++
		}
		col[i] = Empty
	}
	// flood fill empty regions
	region := make([]int, n*n)
	for i := range region {
		region[i] = -1
	}
	stack := make([]int, 0, n*n)
	members := make([]int, 0, n*n)
	id := 0
	for start := 0; start < n*n; start++ {
		if col[start] != Empty || region[start] >= 0 {
			continue
		}
		touch := [3]bool{}
		members = members[:0]
		stack = append(stack[:0], start)
		region[start] = id
		for len(stack) > 0 {
			p := stack[len(stack)-1]
			stack = stack[:len(stack)-1]
			members = append(members, p)
			x, y := p%n, p/n
			for _, d := range [4][2]int{{-1, 0}, {1, 0}, {0, -1}, {0, 1}} {
				nx, ny := x+d[0], y+d[1]
				if nx < 0 || ny < 0 || nx >= n || ny >= n {
					continue
				}
				q := ny*n + nx
				switch col[q] {
				case Empty:
					if region[q] < 0 {
						region[q] = id
						stack = append(stack, q)
					}
				default:
					touch[col[q]] = true
				}
			}
		}
		var owner Color
		if touch[Black] && !touch[White] {
			owner = Black
		} else if touch[White] && !touch[Black] {
			owner = White
		}
		if owner != Empty {
			for _, p := range members {
				r.Owner[p] = int8(owner)
				r.Territory[p] = int8(owner)
			}
			if owner == Black {
				r.BlackTerritory += len(members)
			} else {
				r.WhiteTerritory += len(members)
			}
		}
		id++
	}
	for i, c := range col {
		switch c {
		case Black:
			r.BlackStones++
			r.Owner[i] = 1
		case White:
			r.WhiteStones++
			r.Owner[i] = 2
		}
	}
	h := g.Setup.Handicap
	switch g.Setup.Rules.HandicapComp {
	case "n":
		r.HandicapComp = float64(h)
	case "n-1":
		if h > 1 {
			r.HandicapComp = float64(h - 1)
		}
	}
	switch g.Setup.Rules.Scoring {
	case ScoreTerritory:
		r.HandicapComp = 0
		r.Black = float64(r.BlackTerritory + r.BlackPrisoners)
		r.White = float64(r.WhiteTerritory+r.WhitePrisoners) + r.Komi
	case ScoreArea:
		r.Black = float64(r.BlackTerritory + r.BlackStones)
		r.White = float64(r.WhiteTerritory+r.WhiteStones) + r.Komi + r.HandicapComp
	case ScoreStones:
		r.Black = float64(r.BlackStones)
		r.White = float64(r.WhiteStones) + r.Komi + r.HandicapComp
	}
	diff := r.Black - r.White
	switch {
	case diff > 0:
		r.Winner, r.Margin = Black, diff
		r.Result = "B+" + fmtHalf(diff)
	case diff < 0:
		r.Winner, r.Margin = White, -diff
		r.Result = "W+" + fmtHalf(-diff)
	default:
		r.Result = "0" // jigo (draw)
	}
	return r
}

func fmtHalf(v float64) string {
	if v == math.Trunc(v) {
		return fmt.Sprintf("%d", int(v))
	}
	return fmt.Sprintf("%.1f", v)
}

// ResultString returns the SGF result of a finished game.
func (g *Game) ResultString(dead []int) string {
	if g.Resign {
		return g.Winner.String() + "+R"
	}
	return g.Score(dead).Result
}
