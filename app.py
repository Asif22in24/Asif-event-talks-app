import logging
import os
import xml.etree.ElementTree as ET
import requests
from flask import Flask, jsonify, render_template

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache for release notes
cache = {
    "data": None,
    "last_fetched": None
}

def fetch_and_parse_feed():
    try:
        logger.info("Fetching BigQuery release notes from %s", FEED_URL)
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
        
        # Parse XML
        root = ET.fromstring(response.content)
        
        # Namespace map
        ns = {"atom": "http://www.w3.org/2005/Atom"}
        
        entries = root.findall(".//atom:entry", ns)
        if not entries:
            # Fallback if namespaces are different
            entries = root.findall(".//entry")
            
        parsed_entries = []
        for entry in entries:
            # Title (usually the date)
            title_el = entry.find("atom:title", ns)
            if title_el is None:
                title_el = entry.find("title")
            title = title_el.text.strip() if title_el is not None and title_el.text else "Unknown Date"
            
            # Updated/Published date
            updated_el = entry.find("atom:updated", ns)
            if updated_el is None:
                updated_el = entry.find("updated")
            if updated_el is None:
                updated_el = entry.find("atom:published", ns)
            if updated_el is None:
                updated_el = entry.find("published")
            updated = updated_el.text.strip() if updated_el is not None and updated_el.text else ""
            
            # Content (HTML release notes)
            content_el = entry.find("atom:content", ns)
            if content_el is None:
                content_el = entry.find("content")
            content = content_el.text if content_el is not None else ""
            
            # Link to documentation
            link_el = entry.find("atom:link[@rel='alternate']", ns)
            if link_el is None:
                link_el = entry.find("atom:link", ns)
            if link_el is None:
                link_el = entry.find("link")
                
            link_href = ""
            if link_el is not None:
                link_href = link_el.attrib.get("href", "")
                if not link_href:
                    link_href = link_el.text or ""
            
            # ID
            id_el = entry.find("atom:id", ns)
            if id_el is None:
                id_el = entry.find("id")
            entry_id = id_el.text.strip() if id_el is not None and id_el.text else link_href
            
            parsed_entries.append({
                "id": entry_id,
                "title": title,
                "updated": updated,
                "link": link_href,
                "content": content
            })
            
        return parsed_entries
    except Exception as e:
        logger.error("Error fetching or parsing feed: %s", e)
        raise

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/releases")
def get_releases():
    try:
        # We always fetch fresh if requested by UI, or we can use a quick cache.
        # Since we want to support manual refresh, the UI will call a refresh endpoint or pass a query param.
        # Let's check for a query parameter `refresh=true` to bypass cache.
        # Otherwise, if cached data exists, return it.
        # Wait, let's just make it simple: by default return cached, if refresh=true, refetch.
        from flask import request
        force_refresh = request.args.get("refresh", "false").lower() == "true"
        
        if force_refresh or cache["data"] is None:
            cache["data"] = fetch_and_parse_feed()
            from datetime import datetime
            cache["last_fetched"] = datetime.now().isoformat()
            
        return jsonify({
            "status": "success",
            "last_fetched": cache["last_fetched"],
            "releases": cache["data"]
        })
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

if __name__ == "__main__":
    # Get port from environment or use 5000
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True)
