SHELL := /usr/bin/env bash
export PATH := $(HOME)/.gno/bin:$(HOME)/.local/gno-bin:$(PATH)
export GNOROOT ?= $(HOME)/.gno-src

.PHONY: test lint fmt dev deploy seed

test:
	cd realm && gno test -v ./...

lint:
	cd realm && gno lint ./...

fmt:
	cd realm && gno fmt -w ./*.gno

dev:
	./scripts/dev.sh

deploy:
	@test -n "$(KEY)" || (echo "Usage: make deploy KEY=someday-demo"; exit 1)
	./scripts/deploy.sh "$(KEY)"

seed:
	@test -n "$(KEY)" || (echo "Usage: make seed KEY=someday-demo REALM=gno.land/r/g1.../someday"; exit 1)
	@test -n "$(REALM)" || (echo "REALM is required"; exit 1)
	./scripts/seed.sh "$(KEY)" "$(REALM)"