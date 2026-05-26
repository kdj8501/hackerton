import socketio
import requests
import pyautogui
import pygetwindow as gw
import pyperclip
import time
import random
import sys

# --- Configuration ---
SERVER_URL = "http://localhost:3001"
OLLAMA_URL = "http://localhost:11434/api/generate"
MODEL_NAME = "bnksys/eeve:korean-instruct"
AGENT_NAME = "AI_Agent"
last_sent_message = ""

# Updated based on debug log: "client - Chrome"
BROWSER_TITLE_KEYWORDS = ["client", "Demo Chat", "localhost:5173"]

sio = socketio.Client()

def get_llm_response(prompt):
    """Fetch response from local Ollama LLM with optimized speed."""
    payload = {
        "model": MODEL_NAME,
        "prompt": f"채팅 답변: {prompt}\n(친절하고 짧게 한 문장으로 답하세요)\n답변:",
        "stream": False,
        "options": {
            "num_predict": 50, # 짧은 답변 강제 (속도 향상)
            "temperature": 0.7
        }
    }
    try:
        response = requests.post(OLLAMA_URL, json=payload)
        return response.json().get("response", "반가워요!").strip()
    except Exception as e:
        print(f"Error calling Ollama: {e}")
        return "반가워요!"

def focus_chat_window():
    """Find and focus the browser window containing the chat."""
    windows = gw.getAllWindows()
    # Debug: Print all window titles if not found to help user identify correct keyword
    found = False
    for win in windows:
        if not win.title: continue
        for keyword in BROWSER_TITLE_KEYWORDS:
            if keyword.lower() in win.title.lower():
                try:
                    if win.isMinimized:
                        win.restore()
                    win.activate()
                    time.sleep(0.5)
                    return True
                except Exception as e:
                    print(f"Error activating window: {e}")
    
    print("\n[DEBUG] Could not find chat window. Available windows:")
    for win in windows:
        if win.title: print(f" - {win.title}")
    return False

def send_message_via_gui(text):
    global last_sent_message
    """Fast GUI interaction."""
    if not focus_chat_window():
        print("Could not find chat window!")
        return

    # Minimal delay for realism but much faster
    time.sleep(0.3)
    
    # 1. Clear previous or ensure focused (Enter once)
    pyautogui.press('enter') 
    
    # 2. Type text (Use clipboard for Korean support)
    pyperclip.copy(text)
    last_sent_message = text # Store what we are about to send
    pyautogui.hotkey('ctrl', 'v')
    
    # 3. Minimal delay and send
    time.sleep(0.1)
    pyautogui.press('enter')
    print(f"Fast Sent via GUI: {text}")

@sio.on('connect')
def on_connect():
    print("Connected to chat server.")
    sio.emit('get_rooms')

@sio.on('rooms_list')
def on_rooms(rooms):
    if rooms:
        print(f"Available rooms: {rooms}")
        sio.emit('join_room', rooms[0]) # Join the first room

@sio.on('receive_message')
def on_message(data):
    global last_sent_message
    username = data.get('username')
    content = data.get('content')

    # Don't respond to self (nickname check OR content check)
    if username == AGENT_NAME or content == last_sent_message:
        return

    print(f"New message from {username}: {content}")
    
    # Get AI response
    response = get_llm_response(content)
    print(f"AI Brain says: {response}")
    
    # Interact with GUI
    send_message_via_gui(response)

if __name__ == "__main__":
    try:
        sio.connect(SERVER_URL)
        print(f"Agent '{AGENT_NAME}' is watching...")
        sio.wait()
    except KeyboardInterrupt:
        print("Agent stopped.")
        sys.exit(0)
    except Exception as e:
        print(f"Connection failed: {e}")
