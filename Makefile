# shellcheck disable=SC2034  # Makefile: variables are used in recipes below
REGISTRY=registry.henriquesf.me
API_IMAGE=$(REGISTRY)/tennis/tennis-api
FE_IMAGE=$(REGISTRY)/tennis/tennis-frontend
# Version tag: latest git tag, or override with `make VERSION=vX.Y.Z build`
# (command-line VERSION always overrides this default)
VERSION=$(shell git describe --tags --abbrev=0 2>/dev/null || echo dev)

.PHONY: build push release help

help:
	@echo "Available targets:"
	@echo "  build    Build both images (tags: <version>, latest)"
	@echo "  push     Push both images to $(REGISTRY)"
	@echo "  release  build + push"
	@echo ""
	@echo "VERSION defaults to the latest git tag; override with VERSION=vX.Y.Z"

build:
	docker build -t $(API_IMAGE):$(VERSION) -t $(API_IMAGE):latest ./api
	docker build \
		--build-arg VITE_API_URL=$(VITE_API_URL) \
		-t $(FE_IMAGE):$(VERSION) -t $(FE_IMAGE):latest ./frontend

push:
	docker push $(API_IMAGE):$(VERSION)
	docker push $(API_IMAGE):latest
	docker push $(FE_IMAGE):$(VERSION)
	docker push $(FE_IMAGE):latest

release: build push
