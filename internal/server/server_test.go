package server

import (
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/rom/grandmastergo/internal/config"
	"github.com/rom/grandmastergo/internal/engine"
	"github.com/rom/grandmastergo/internal/scores"
)

func newTest(t *testing.T, mut func(*config.Config)) http.Handler {
	t.Helper()
	cfg := config.Default()
	cfg.DataDir = t.TempDir()
	if mut != nil {
		mut(&cfg)
	}
	st, err := scores.Open(cfg.DataDir, cfg.Scores.MaxEntries)
	if err != nil {
		t.Fatal(err)
	}
	web := fstest.MapFS{
		"index.html":    {Data: []byte("<!doctype html><title>t</title>" + strings.Repeat("x", 2000))},
		"js/main.js":    {Data: []byte("console.log(1)")},
		"css/style.css": {Data: []byte("body{}")},
	}
	s, err := New(&cfg, web, st, slog.New(slog.NewTextHandler(io.Discard, nil)))
	if err != nil {
		t.Fatal(err)
	}
	return s.Handler()
}

func do(h http.Handler, r *http.Request) *httptest.ResponseRecorder {
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	return w
}

func TestHealthAndHeaders(t *testing.T) {
	h := newTest(t, nil)
	w := do(h, httptest.NewRequest("GET", "/healthz", nil))
	if w.Code != 200 || w.Body.String() != "ok\n" {
		t.Fatalf("healthz: %d %q", w.Code, w.Body)
	}
	for _, k := range []string{"Content-Security-Policy", "X-Content-Type-Options", "Referrer-Policy"} {
		if w.Header().Get(k) == "" {
			t.Errorf("missing header %s", k)
		}
	}
}

func TestStatic(t *testing.T) {
	h := newTest(t, nil)
	w := do(h, httptest.NewRequest("GET", "/", nil))
	if w.Code != 200 || !strings.Contains(w.Body.String(), "<title>") {
		t.Fatalf("index: %d", w.Code)
	}
	etag := w.Header().Get("ETag")
	if etag == "" {
		t.Fatal("no etag")
	}
	r := httptest.NewRequest("GET", "/", nil)
	r.Header.Set("If-None-Match", etag)
	if w := do(h, r); w.Code != http.StatusNotModified {
		t.Errorf("conditional get: %d", w.Code)
	}
	r = httptest.NewRequest("GET", "/", nil)
	r.Header.Set("Accept-Encoding", "gzip")
	if w := do(h, r); w.Header().Get("Content-Encoding") != "gzip" {
		t.Errorf("expected gzip")
	}
	if w := do(h, httptest.NewRequest("GET", "/js/main.js", nil)); !strings.HasPrefix(w.Header().Get("Content-Type"), "text/javascript") {
		t.Errorf("js content type %q", w.Header().Get("Content-Type"))
	}
	if w := do(h, httptest.NewRequest("POST", "/", nil)); w.Code != http.StatusMethodNotAllowed {
		t.Errorf("post static: %d", w.Code)
	}
	if w := do(h, httptest.NewRequest("GET", "/api/nope", nil)); w.Code != 404 {
		t.Errorf("api 404: %d", w.Code)
	}
}

func post(body string, origin string) *http.Request {
	r := httptest.NewRequest("POST", "http://example.test/api/scores", strings.NewReader(body))
	r.Header.Set("Content-Type", "application/json")
	if origin != "" {
		r.Header.Set("Origin", origin)
	}
	return r
}

// good is a valid submission: a short 9x9 game Black wins with walls.
var good = func() string {
	var ms []engine.Move
	for y := 0; y < 9; y++ {
		ms = append(ms, engine.Move{Color: engine.Black, X: 4, Y: y}, engine.Move{Color: engine.White, X: 7, Y: y})
	}
	ms = append(ms, engine.Move{Color: engine.Black, Pass: true}, engine.Move{Color: engine.White, Pass: true})
	g, _ := engine.Replay(engine.Setup{Size: 9, Rules: engine.Presets["chinese"]}, ms)
	pts, _ := engine.Points(engine.PointsInput{Difficulty: "normal", Size: 9, PlayerColor: engine.Black, Margin: g.Score(nil).Margin})
	b, _ := json.Marshal(scores.Submission{Name: "Ann", Score: pts, Difficulty: "normal", Size: 9,
		Rules: engine.Presets["chinese"], PlayerColor: "B", Moves: engine.MoveString(ms), Seconds: 300})
	return string(b)
}()

func TestScoresFlow(t *testing.T) {
	h := newTest(t, nil)
	w := do(h, post(good, "http://example.test"))
	if w.Code != 200 {
		t.Fatalf("submit: %d %s", w.Code, w.Body)
	}
	var res struct {
		Rank int `json:"rank"`
	}
	json.Unmarshal(w.Body.Bytes(), &res)
	if res.Rank != 1 {
		t.Errorf("rank %d", res.Rank)
	}
	w = do(h, httptest.NewRequest("GET", "/api/scores?difficulty=all", nil))
	var list struct {
		Entries []scores.Entry `json:"entries"`
	}
	json.Unmarshal(w.Body.Bytes(), &list)
	if len(list.Entries) != 1 || list.Entries[0].Name != "Ann" {
		t.Fatalf("list: %s", w.Body)
	}
	if w := do(h, httptest.NewRequest("GET", "/api/scores?difficulty=bogus", nil)); w.Code != 400 {
		t.Errorf("bogus difficulty: %d", w.Code)
	}
}

func TestSubmitRejects(t *testing.T) {
	h := newTest(t, nil)
	if w := do(h, post(good, "https://evil.test")); w.Code != 403 {
		t.Errorf("cross origin: %d", w.Code)
	}
	r := post(good, "")
	r.Header.Set("Content-Type", "text/plain")
	if w := do(h, r); w.Code != 415 {
		t.Errorf("content type: %d", w.Code)
	}
	if w := do(h, post(`{"name":"x","extra":1}`, "")); w.Code != 400 {
		t.Errorf("unknown field: %d", w.Code)
	}
	if w := do(h, post(strings.Replace(good, `"score":`, `"score":1`, 1), "")); w.Code != 400 {
		t.Errorf("implausible score: %d", w.Code)
	}
	if w := do(h, post(`{"name":"`+strings.Repeat("a", 20000)+`"}`, "")); w.Code != 400 {
		t.Errorf("oversized: %d", w.Code)
	}
}

func TestRateLimit(t *testing.T) {
	h := newTest(t, func(c *config.Config) { c.Scores.SubmitPerMinute = 2 })
	codes := []int{}
	for i := 0; i < 3; i++ {
		codes = append(codes, do(h, post(good, "")).Code)
	}
	if codes[2] != http.StatusTooManyRequests {
		t.Errorf("codes %v", codes)
	}
}

func TestScoresDisabled(t *testing.T) {
	h := newTest(t, func(c *config.Config) { c.Scores.Enabled = false })
	if w := do(h, post(good, "")); w.Code != 403 {
		t.Errorf("disabled submit: %d", w.Code)
	}
}
