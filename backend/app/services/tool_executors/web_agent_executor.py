"""
Web Agent Executor - Handles tool execution for the web agent.

Educational Note: This executor routes tool calls from the web agent
to the appropriate services. It handles:
    - tavily_search: Routes to tavily_service
    - return_search_result: Extracts final result (termination signal)

Server tools (web_search, web_fetch) are handled by Claude automatically
and don't need execution here.
"""

from typing import Dict, Any, Tuple, Union, List


class WebAgentExecutor:
    """
    Executor for web agent tools.

    Educational Note: The executor pattern separates tool routing from
    the agent loop logic. This makes it easy to add new tools or
    modify execution behavior without changing the agent service.
    """

    # Tool that signals agent completion
    TERMINATION_TOOL = "return_search_result"

    def __init__(self):
        """Initialize the executor."""
        pass
    
    def _create_web_citation_id(self, index: int, url: str) -> str:
        """
        Create a unique citation ID for web search results.
    
        Format: web_{index}_{url_hash}
        Example: web_1_abc123
    
        Args:
            index: Result index (1-based)
            url: Source URL
        
        Returns:
            Citation ID string
        """
        import hashlib
        # Create short hash from URL (first 8 chars)
        url_hash = hashlib.md5(url.encode()).hexdigest()[:8]
        return f"web_{index}_{url_hash}"
    
    def _extract_citation_metadata(self, results: List[Dict]) -> Dict[str, Dict[str, str]]:
        """
        Extract citation metadata (URL, title) for all web search results.
        
        Educational Note: This creates a lookup table mapping citation IDs
        to their source URLs and titles. The frontend uses this to display
        clickable citations with proper source information.
        
        Args:
            results: List of search results from Tavily
        
        Returns:
            Dict mapping citation_id -> {url, title}
            Example: {"web_1_abc123": {"url": "https://...", "title": "..."}}
        """
        metadata = {}
        for i, result in enumerate(results, 1):
            url = result.get("url", "")
            title = result.get("title", "Untitled")
            citation_id = self._create_web_citation_id(i, url)
            metadata[citation_id] = {
                "url": url,
                "title": title
            }
        return metadata
    
    def execute_tool(
        self,
        tool_name: str,
        tool_input: Dict[str, Any]
    ) -> Tuple[Dict[str, Any], bool]:
        """
        Execute a tool and return the result.

        Educational Note: Returns a tuple of (result, is_termination).
        The is_termination flag tells the agent loop to stop processing.

        Args:
            tool_name: Name of the tool to execute
            tool_input: Input parameters for the tool

        Returns:
            Tuple of (tool_result, is_termination_signal)
        """
        # Check for termination tool
        if tool_name == self.TERMINATION_TOOL:
            return self._handle_termination(tool_input), True

        # Route to appropriate service
        if tool_name == "tavily_search":
            formatted_text, citation_metadata = self._execute_tavily_search(tool_input)
            print(f"🔍 DEBUG: Citation metadata created: {citation_metadata}")
            return {
                "content": formatted_text,
                "citation_metadata": citation_metadata
            }, False

        # Unknown tool
        return {
            "success": False,
            "error": f"Unknown tool: {tool_name}"
        }, False

    def _execute_tavily_search(self, tool_input: Dict[str, Any]) -> Tuple[str, Dict[str, Dict[str, str]]]:
        """
        Execute Tavily search tool and format result with citation IDs.

        Educational Note: Now returns BOTH formatted text AND citation metadata.
        The metadata will be stored and sent to frontend for citation display.

        Args:
            tool_input: Contains 'query' parameter

        Returns:
            Tuple of (formatted_text, citation_metadata)
            citation_metadata: Dict mapping citation_id -> {url, title}
        """
        from app.services.integrations.tavily import tavily_service

        query = tool_input.get("query", "")
        result = tavily_service.search(query=query)

        # Format the result as a clean readable string
        if not result.get("success"):
            return f"Search failed: {result.get('error', 'Unknown error')}", {}

        # Build formatted output with citation support
        output_parts = []

        # Add AI-generated answer if available
        answer = result.get("answer")
        if answer:
            output_parts.append(f"## Summary from Web Search\n{answer}\n")

        # Add search results with citation IDs
        results = result.get("results", [])
        citation_metadata = {}
        
        if results:
            # Extract metadata first (for frontend)
            citation_metadata = self._extract_citation_metadata(results)
            print(f"🔍 DEBUG: Extracted {len(citation_metadata)} citation metadata entries")
            
            output_parts.append("## Web Search Results")
            output_parts.append(f"Found {len(results)} relevant sources.\n")
            output_parts.append("Use the citation_id in your response: [[cite:citation_id]]\n")
        
            for i, r in enumerate(results, 1):
                title = r.get("title", "Untitled")
                url = r.get("url", "")
                content = r.get("content", "")
            
                # Create citation ID
                citation_id = self._create_web_citation_id(i, url)
            
                output_parts.append(f"\n### Source {i}")
                output_parts.append(f"**citation_id:** {citation_id}")
                output_parts.append(f"**Title:** {title}")
                output_parts.append(f"**URL:** {url}")
                output_parts.append(f"\n{content}\n")
                output_parts.append("---")

        formatted_text = "\n".join(output_parts) if output_parts else "No results found."
        return formatted_text, citation_metadata

    def _handle_termination(self, tool_input: Dict[str, Any]) -> Dict[str, Any]:
        """
        Handle the termination tool (return_search_result).

        Educational Note: This tool signals that the agent has finished
        its task. We extract and validate the final result structure.

        Args:
            tool_input: Final result from the agent

        Returns:
            Validated result structure
        """
        # Validate required fields
        success = tool_input.get("success", False)
        content = tool_input.get("content", "")

        if not content and success:
            return {
                "success": False,
                "error": "No content provided despite success=true"
            }

        # Return the structured result
        return {
            "success": success,
            "title": tool_input.get("title", ""),
            "url": tool_input.get("url", ""),
            "content": content,
            "summary": tool_input.get("summary", ""),
            "content_type": tool_input.get("content_type", "other"),
            "source_urls": tool_input.get("source_urls", []),
            "error_message": tool_input.get("error_message")
        }

    def is_termination_tool(self, tool_name: str) -> bool:
        """
        Check if a tool is the termination signal.

        Args:
            tool_name: Name of the tool

        Returns:
            True if this tool signals agent completion
        """
        return tool_name == self.TERMINATION_TOOL


# Singleton instance
web_agent_executor = WebAgentExecutor()