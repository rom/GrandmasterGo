// Package web embeds the browser client.
//
// wasm/engine.wasm is built by "make wasm" (GOOS=js GOARCH=wasm) from
// cmd/wasm before the server binary is built; see the Makefile. The dev/
// directory (component test pages) is deliberately not embedded.
package web

import (
	"embed"
	"io/fs"
)

//go:embed index.html manifest.webmanifest favicon.svg css js fonts i18n vendor wasm
var files embed.FS

// FS returns the client files rooted at the web directory.
func FS() fs.FS { return files }
