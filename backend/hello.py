import logging
import asyncio
import sys

if sys.platform.startswith("win"):
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, HttpUrl
from typing import Optional, List
import uvicorn
import requests
from bs4 import BeautifulSoup
from urllib.parse import urljoin, urlparse

from playwright.async_api import async_playwright

# -------------------------------------------------
# Setup logging
# -------------------------------------------------
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# -------------------------------------------------
# FastAPI app
# -------------------------------------------------
app = FastAPI(
    title="Website Cloner API",
    description="FastAPI backend for cloning websites using Playwright",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -------------------------------------------------
# Models
# -------------------------------------------------
class CloneRequest(BaseModel):
    url: HttpUrl

# -------------------------------------------------
# Helpers
# -------------------------------------------------
def rewrite_resource_urls(soup: BeautifulSoup, base_url: str):
    for tag in soup.find_all(['a', 'link', 'script', 'img']):
        attr = 'href' if tag.name in ['a', 'link'] else 'src'
        if tag.has_attr(attr):
            original = tag[attr]
            if original.startswith(('javascript:', '#', 'mailto:')):
                continue
            tag[attr] = urljoin(base_url, original)

# -------------------------------------------------
# Requests-based fetch
# -------------------------------------------------
def fetch_page(url: str) -> dict:
    resp = requests.get(url, timeout=10)
    resp.raise_for_status()

    soup = BeautifulSoup(resp.text, "html.parser")
    rewrite_resource_urls(soup, url)

    return {
        "url": url,
        "html": str(soup),
    }

# -------------------------------------------------
# Playwright scraper
# -------------------------------------------------
async def scrape_site_with_playwright(url: str) -> dict:
    logger.info(f"Scraping {url}")
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        page = await browser.new_page()
        await page.goto(url, wait_until="networkidle")
        content = await page.content()
        await browser.close()

    return {"url": url, "html": content}

# -------------------------------------------------
# Routes
# -------------------------------------------------
@app.get("/")
async def root():
    return {"status": "running"}

@app.post("/clone")
async def clone_website(data: CloneRequest):
    try:
        result = await scrape_site_with_playwright(str(data.url))
        return {
            "html": result["html"],
            "source_url": str(data.url)
        }
    except Exception as e:
        logger.exception("Clone failed")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/clone/download")
async def download_cloned_html(url: HttpUrl):
    data = fetch_page(str(url))
    return Response(
        content=data["html"],
        media_type="text/html",
        headers={"Content-Disposition": 'attachment; filename="cloned_page.html"'}
    )

# -------------------------------------------------
# Run
# -------------------------------------------------
def main():
    uvicorn.run("hello:app", host="0.0.0.0", port=8000, reload=True)

if __name__ == "__main__":
    main()
