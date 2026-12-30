#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# dependencies = [
#   "mcp==1.30.0",
#   "httpx==0.28.1",
#   "pydantic>=2.12,<3",
#   "tomli>=2; python_version < '3.11'",
# ]
# ///
"""Run with uv run --no-project cli/echoflow_ppt_mcp.py."""

import argparse
from pathlib import Path
from urllib.parse import urlsplit

from banana_cli.config import resolve_config
from banana_cli.errors import ConfigError
from banana_cli.mcp_server import create_server


def main() -> None:
    parser = argparse.ArgumentParser(description="EchoFlow SlideMates MCP server (stdio)")
    target = parser.add_mutually_exclusive_group()
    target.add_argument("--base-url", help="PPT API origin, defaults to the banana-cli configuration")
    target.add_argument(
        "--desktop-root", type=Path, help="Desktop data directory containing data/database.db"
    )
    args = parser.parse_args()
    try:
        config = resolve_config(base_url=args.base_url)
        url = urlsplit(config.base_url)
        if not url.hostname or url.username is not None or url.query or url.fragment:
            parser.error("Use a backend URL without credentials, a query or a fragment")
    except (ConfigError, ValueError):
        parser.error("Check the banana-cli configuration and BANANA_CLI_* environment variables")
    create_server(config, desktop_root=args.desktop_root).run(transport="stdio")


if __name__ == "__main__":
    main()
