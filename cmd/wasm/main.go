//go:build js && wasm

// Command wasm exposes the Go engine (rules, scoring, AI) to the browser as
// the global object GoEngine. The client loads it twice: on the main thread
// for the rules and in a Web Worker for the AI, so thinking never blocks
// the animations.
//
// Every function takes and returns plain values or JSON strings; errors are
// returned as {"error": "..."}.
package main

import (
	"encoding/json"
	"syscall/js"

	"github.com/rom/grandmastergo/internal/engine"
)

var version = "dev"

var (
	games  = map[int]*engine.Game{}
	nextID = 1
)

type point struct {
	X int `json:"x"`
	Y int `json:"y"`
}

type state struct {
	ID       int     `json:"id"`
	Size     int     `json:"size"`
	Board    []int   `json:"board"`
	ToPlay   int     `json:"toPlay"`
	Captures [2]int  `json:"captures"` // [by black, by white]
	Ko       *point  `json:"ko"`
	Moves    int     `json:"moves"`
	Passes   int     `json:"passes"`
	Over     bool    `json:"over"`
	Resign   bool    `json:"resign"`
	Winner   int     `json:"winner"`
	Last     *lastMv `json:"last"`
	Record   string  `json:"record"`
	Handicap int     `json:"handicap"`
}

type lastMv struct {
	X      int  `json:"x"`
	Y      int  `json:"y"`
	Color  int  `json:"color"`
	Pass   bool `json:"pass"`
	Resign bool `json:"resign"`
}

func stateOf(id int, g *engine.Game) state {
	snap := g.Board.Snapshot()
	board := make([]int, len(snap))
	for i, v := range snap {
		board[i] = int(v)
	}
	s := state{ID: id, Size: g.Size(), Board: board, ToPlay: int(g.ToPlay),
		Captures: [2]int{g.Board.Captures[engine.Black], g.Board.Captures[engine.White]},
		Moves:    len(g.Moves), Passes: g.Passes, Over: g.Over, Resign: g.Resign, Winner: int(g.Winner),
		Record: engine.MoveString(g.Moves), Handicap: g.Setup.Handicap}
	if k := g.Board.Ko; k != 0 {
		x, y := g.Board.XY(k)
		s.Ko = &point{x, y}
	}
	if n := len(g.Moves); n > 0 {
		m := g.Moves[n-1]
		s.Last = &lastMv{X: m.X, Y: m.Y, Color: int(m.Color), Pass: m.Pass, Resign: m.Resign}
	}
	return s
}

func out(v any) any {
	b, err := json.Marshal(v)
	if err != nil {
		return errJSON(err.Error())
	}
	return string(b)
}

func errJSON(msg string) any {
	b, _ := json.Marshal(map[string]string{"error": msg})
	return string(b)
}

func game(args []js.Value) (int, *engine.Game, bool) {
	if len(args) == 0 {
		return 0, nil, false
	}
	id := args[0].Int()
	g, ok := games[id]
	return id, g, ok
}

type setupJSON struct {
	Size     int          `json:"size"`
	Rules    engine.Rules `json:"rules"`
	Handicap int          `json:"handicap"`
	Moves    string       `json:"moves"`
}

func newGame(this js.Value, args []js.Value) any {
	var s setupJSON
	if len(args) < 1 || json.Unmarshal([]byte(args[0].String()), &s) != nil {
		return errJSON("bad setup")
	}
	setup := engine.Setup{Size: s.Size, Rules: s.Rules, Handicap: s.Handicap}
	g, err := engine.NewGame(setup)
	if err != nil {
		return errJSON(err.Error())
	}
	if s.Moves != "" {
		first := engine.Black
		if g.Setup.Handicap >= 2 {
			first = engine.White
		}
		ms, err := engine.ParseMoves(s.Moves, s.Size, first)
		if err != nil {
			return errJSON(err.Error())
		}
		if g, err = engine.Replay(g.Setup, ms); err != nil {
			return errJSON(err.Error())
		}
	}
	id := nextID
	nextID++
	games[id] = g
	return out(stateOf(id, g))
}

func free(this js.Value, args []js.Value) any {
	if len(args) > 0 {
		delete(games, args[0].Int())
	}
	return nil
}

func getState(this js.Value, args []js.Value) any {
	id, g, ok := game(args)
	if !ok {
		return errJSON("no such game")
	}
	return out(stateOf(id, g))
}

func check(this js.Value, args []js.Value) any {
	_, g, ok := game(args)
	if !ok || len(args) < 3 {
		return "no such game"
	}
	if err := g.Check(args[1].Int(), args[2].Int(), g.ToPlay); err != nil {
		return errName(err)
	}
	return ""
}

// errName maps engine errors to stable ids the client translates.
func errName(err error) string {
	switch err {
	case engine.ErrOccupied:
		return "occupied"
	case engine.ErrSuicide:
		return "suicide"
	case engine.ErrKo:
		return "ko"
	case engine.ErrSuperko:
		return "superko"
	case engine.ErrOutside:
		return "outside"
	case engine.ErrOver:
		return "over"
	}
	return err.Error()
}

func play(this js.Value, args []js.Value) any {
	id, g, ok := game(args)
	if !ok || len(args) < 3 {
		return errJSON("no such game")
	}
	c := g.ToPlay
	if err := g.Play(args[1].Int(), args[2].Int()); err != nil {
		return errJSON(errName(err))
	}
	col := int(c.Opp())
	if g.Board.At(args[1].Int(), args[2].Int()) == engine.Empty {
		col = int(c) // a (multi-stone) suicide removed the player's own stones
	}
	caps := make([]map[string]int, 0, len(g.LastCaptured))
	for _, p := range g.LastCaptured {
		x, y := g.Board.XY(p)
		caps = append(caps, map[string]int{"x": x, "y": y, "color": col})
	}
	return out(map[string]any{"ok": true, "captured": caps, "state": stateOf(id, g)})
}

func pass(this js.Value, args []js.Value) any {
	id, g, ok := game(args)
	if !ok {
		return errJSON("no such game")
	}
	if err := g.Pass(); err != nil {
		return errJSON(errName(err))
	}
	return out(map[string]any{"ok": true, "state": stateOf(id, g)})
}

func resign(this js.Value, args []js.Value) any {
	id, g, ok := game(args)
	if !ok || len(args) < 2 {
		return errJSON("no such game")
	}
	if err := g.ResignBy(engine.Color(args[1].Int())); err != nil {
		return errJSON(errName(err))
	}
	return out(map[string]any{"ok": true, "state": stateOf(id, g)})
}

func undo(this js.Value, args []js.Value) any {
	id, g, ok := game(args)
	if !ok || len(args) < 2 {
		return errJSON("no such game")
	}
	if err := g.Undo(args[1].Int()); err != nil {
		return errJSON(err.Error())
	}
	return out(map[string]any{"ok": true, "state": stateOf(id, g)})
}

func think(this js.Value, args []js.Value) any {
	_, g, ok := game(args)
	if !ok || len(args) < 4 {
		return errJSON("no such game")
	}
	lv, found := engine.Levels[args[1].String()]
	if !found {
		return errJSON("unknown level")
	}
	scale := args[3].Float()
	if scale > 0 {
		lv.MaxMillis = int(float64(lv.MaxMillis) * scale)
		lv.Playouts = int(float64(lv.Playouts) * scale)
	}
	t := engine.Think(g, lv, uint64(args[2].Float()))
	return out(t)
}

func ownership(this js.Value, args []js.Value) any {
	_, g, ok := game(args)
	if !ok || len(args) < 3 {
		return errJSON("no such game")
	}
	own := engine.Ownership(g, args[1].Int(), uint64(args[2].Float()))
	dead := engine.DeadFromOwnership(g.Board, own)
	if dead == nil {
		dead = []int{}
	}
	// lead for black under area counting, komi included
	return out(map[string]any{"ownership": own, "dead": dead})
}

func score(this js.Value, args []js.Value) any {
	_, g, ok := game(args)
	if !ok || len(args) < 2 {
		return errJSON("no such game")
	}
	var dead []int
	if err := json.Unmarshal([]byte(args[1].String()), &dead); err != nil {
		return errJSON("bad dead list")
	}
	return out(g.Score(dead))
}

func points(this js.Value, args []js.Value) any {
	var in engine.PointsInput
	if len(args) < 1 || json.Unmarshal([]byte(args[0].String()), &in) != nil {
		return 0
	}
	p, err := engine.Points(in)
	if err != nil {
		return 0
	}
	return float64(p)
}

func sgf(this js.Value, args []js.Value) any {
	_, g, ok := game(args)
	if !ok || len(args) < 4 {
		return ""
	}
	return g.SGF(args[1].String(), args[2].String(), args[3].String())
}

func presets(this js.Value, args []js.Value) any {
	return out(map[string]any{"rules": engine.Presets, "order": engine.PresetIDs, "levels": engine.LevelIDs, "version": version})
}

func handicapPoints(this js.Value, args []js.Value) any {
	if len(args) < 2 {
		return "[]"
	}
	return out(engine.HandicapPoints(args[0].Int(), args[1].Int()))
}

func main() {
	api := map[string]any{
		"version":        version,
		"presets":        js.FuncOf(presets),
		"newGame":        js.FuncOf(newGame),
		"free":           js.FuncOf(free),
		"state":          js.FuncOf(getState),
		"check":          js.FuncOf(check),
		"play":           js.FuncOf(play),
		"pass":           js.FuncOf(pass),
		"resign":         js.FuncOf(resign),
		"undo":           js.FuncOf(undo),
		"think":          js.FuncOf(think),
		"ownership":      js.FuncOf(ownership),
		"score":          js.FuncOf(score),
		"points":         js.FuncOf(points),
		"sgf":            js.FuncOf(sgf),
		"handicapPoints": js.FuncOf(handicapPoints),
		"maxHandicap":    js.FuncOf(func(this js.Value, args []js.Value) any { return engine.MaxHandicap(args[0].Int()) }),
	}
	js.Global().Set("GoEngine", js.ValueOf(api))
	if cb := js.Global().Get("__goEngineReady"); cb.Type() == js.TypeFunction {
		cb.Invoke()
	}
	select {}
}
