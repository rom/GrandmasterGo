# Grandmaster Go build helpers.
VERSION ?= $(shell git describe --tags --always --dirty 2>/dev/null || echo dev)
BIN     := bin/grandmastergo
WASM    := web/wasm/engine.wasm
GOFLAGS := -trimpath -buildvcs=false
LDFLAGS := -s -w -X main.version=$(VERSION)

# CGO must be off: the sandbox uses syscall.AllThreadsSyscall, which only
# exists in cgo-free binaries. The result is a fully static executable.
export CGO_ENABLED=0

.PHONY: all build wasm test test-go test-js vet run demo certs install uninstall dist screenshots clean

all: build

# The engine (rules, scoring, AI) is compiled to WebAssembly for the
# browser; the server embeds it together with the rest of web/.
wasm:
	GOOS=js GOARCH=wasm go build $(GOFLAGS) -ldflags '-s -w' -o $(WASM) ./cmd/wasm
	cp "$$(go env GOROOT)/lib/wasm/wasm_exec.js" web/js/wasm_exec.js 2>/dev/null || \
	  cp "$$(go env GOROOT)/misc/wasm/wasm_exec.js" web/js/wasm_exec.js

build: wasm
	go build $(GOFLAGS) -ldflags '$(LDFLAGS)' -o $(BIN) ./cmd/grandmastergo

test: vet test-go test-js

test-go: wasm
	go test ./...

# client tests (Node 20+): translations and the engine through WebAssembly
test-js: wasm
	node --test web/test/*.test.mjs

vet: wasm
	go vet ./...
	GOOS=js GOARCH=wasm go vet ./cmd/wasm
	GOOS=darwin GOARCH=arm64 go vet ./...

# make run PORT=9000
PORT ?= 8080
run: build
	$(BIN) -config configs/grandmastergo.json -data-dir data -port $(PORT) -sandbox=false -log-level debug

demo: build
	$(BIN) -config configs/grandmastergo.json -data-dir data -port $(PORT) -sandbox=false -demo -skip-intro

certs:
	scripts/gen-selfsigned.sh -o tls/grandmastergo

install: build
	sudo scripts/install.sh -b $(BIN)

uninstall:
	sudo scripts/install.sh --uninstall

# README screenshots (needs Node and Playwright with Chromium)
screenshots: build
	node scripts/screenshots.mjs

# static release binaries
dist: wasm
	@mkdir -p dist
	for t in linux/amd64 linux/arm64 darwin/arm64 windows/amd64; do \
	  os=$${t%/*}; arch=$${t#*/}; ext=; [ $$os = windows ] && ext=.exe; \
	  GOOS=$$os GOARCH=$$arch go build $(GOFLAGS) -ldflags '$(LDFLAGS)' -o dist/grandmastergo-$$os-$$arch$$ext ./cmd/grandmastergo; \
	done

clean:
	go clean
	rm -f $(BIN) $(WASM) dist/grandmastergo-*
