.DEFAULT_GOAL := help
.PHONY: help setup lint test check demo browser smoke

help: ## Show available development commands
	@awk -F ':.*## ' '/^[a-z-]+:.*## / { printf "make %-6s %s\n", $$1, $$2 }' Makefile

setup: ## Install locked dependencies and generate the local database client
	npm ci
	npx --no-install prisma generate

lint: ## Check TypeScript without modifying the source tree
	npm run typecheck

test: ## Run the ledger and offline account summary tests
	npm test
	python3 -B -m unittest discover -s tests -p 'test_*.py'

demo: ## Build the self-contained Apartment 4B HTML file
	npm run demo

browser: demo ## Exercise the standalone edition in Chromium
	node --test tests/browser.mjs

smoke: ## Start the local stack and exercise the Next.js edition in Chromium
	docker compose up --build --wait --wait-timeout 150
	WEB=1 node --test tests/browser.mjs

check: lint test demo ## Verify both the offline edition and the Next.js app
	NEXT_TELEMETRY_DISABLED=1 npm run build
