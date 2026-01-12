from transformers import AutoModelForCausalLM, AutoTokenizer
import torch

class EduTechChatbot:
    def __init__(self, model_name="microsoft/DialoGPT-medium"):
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        self.tokenizer = AutoTokenizer.from_pretrained(model_name)
        self.model = AutoModelForCausalLM.from_pretrained(model_name).to(self.device)
        
        # Set pad token for the tokenizer
        self.tokenizer.pad_token = self.tokenizer.eos_token
        
        # Initialize conversation history
        self.chat_history_ids = None
    
    def generate_response(self, user_input, max_length=1000, temperature=0.7):
        # Encode the user input and add eos_token
        input_ids = self.tokenizer.encode(
            user_input + self.tokenizer.eos_token, 
            return_tensors='pt'
        ).to(self.device)
        
        # Append to chat history
        if self.chat_history_ids is not None:
            input_ids = torch.cat([self.chat_history_ids, input_ids], dim=-1)
        
        # Generate response
        self.chat_history_ids = self.model.generate(
            input_ids,
            max_length=max_length,
            temperature=temperature,
            pad_token_id=self.tokenizer.eos_token_id,
            do_sample=True,
            top_p=0.9,
            top_k=50,
            no_repeat_ngram_size=3
        )
        
        # Decode and return the response
        response = self.tokenizer.decode(
            self.chat_history_ids[:, input_ids.shape[-1]:][0], 
            skip_special_tokens=True
        )
        
        return response

    def train_on_custom_data(self, training_text, epochs=3, batch_size=4):
        # Tokenize the training data
        inputs = self.tokenizer(
            training_text,
            return_tensors='pt',
            max_length=512,
            truncation=True,
            padding='max_length'
        ).to(self.device)
        
        # Prepare the model for training
        self.model.train()
        
        # Define optimizer
        optimizer = torch.optim.AdamW(self.model.parameters(), lr=5e-5)
        
        # Training loop
        for epoch in range(epochs):
            # Forward pass
            outputs = self.model(
                inputs['input_ids'],
                labels=inputs['input_ids'],
                attention_mask=inputs['attention_mask']
            )
            
            # Backward pass and optimize
            loss = outputs.loss
            loss.backward()
            optimizer.step()
            optimizer.zero_grad()
            
            print(f"Epoch {epoch+1}/{epochs}, Loss: {loss.item()}")
        
        print("Training completed!")

# Example usage
if __name__ == "__main__":
    # Initialize the chatbot
    chatbot = EduTechChatbot()
    
    # Example training data (replace with your course data)
    training_data = """
    Welcome to Learning Point! I'm your EduTech Assistant.
    We offer courses like:
    - Intro to Computers
    - Operating Systems
    - Networking Basics
    - Master MS Office
    Our center is located at Thakur Mandir Jaspur.
    """
    
    # Train the model on custom data
    print("Training the model...")
    chatbot.train_on_custom_data(training_data)
    
    # Chat loop
    print("Chatbot is ready! Type 'exit' to end the conversation.")
    while True:
        user_input = input("You: ")
        if user_input.lower() == 'exit':
            break
            
        response = chatbot.generate_response(user_input)
        print(f"Assistant: {response}")
