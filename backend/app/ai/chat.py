"""Open conversation with Officer Bean. No database access, so the Vercel demo can use it too.

This is one plain model call, not an agent: the game rules and the player's roster fit in the
prompt, and chatting never changes anything, so there are no tools to choose between.
"""

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage

from app.ai import prompts
from app.ai.client import HabitAI
from app.config import get_settings
from app.schemas import ChatReply, ChatRequest


def converse(ai: HabitAI, body: ChatRequest) -> ChatReply:
    settings = get_settings()
    system = prompts.chat_prompt(
        body.case_file,
        ready_days=settings.ready_threshold_days,
        contained_days=settings.contained_after_clean_days,
        closed_days=settings.closed_after_clean_days,
    )
    turns = [
        (HumanMessage if message.role == "user" else AIMessage)(message.text)
        for message in body.messages
    ]
    return ChatReply(reply=ai.chat([SystemMessage(system), *turns]))
