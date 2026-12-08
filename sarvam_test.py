import os
from dotenv import load_dotenv
from sarvamai import SarvamAI

# Load environment variables from .env
load_dotenv()

api_key = os.getenv("SARVAM_API_KEY")
if not api_key:
    raise ValueError("SARVAM_API_KEY not found in environment. Please set it in .env.")

# Initialize the Sarvam AI client
client = SarvamAI(api_subscription_key=api_key)

# Make a chat completion call with the sarvam-105b-conversations model
response = client.chat.completions(
    model="sarvam-105b-conversations",
    messages=[
        {"role": "user", "content": "Hello! Please introduce yourself in one short sentence in Hindi."}
    ]
)

# Print the reply
reply = response.choices[0].message.content
print("Sarvam AI Reply:\n" + reply)
