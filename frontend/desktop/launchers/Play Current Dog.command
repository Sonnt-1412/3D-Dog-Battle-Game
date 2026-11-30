#!/bin/bash
cd "$(dirname "$0")/.." || exit 1
exec ../../.venv/bin/python play_park.py --breed saved_images-1-deer-frame
