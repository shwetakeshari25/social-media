# VidiAI - Social Media Video Analytics Tracker

A decoupled frontend/backend application for tracking and analyzing social media video metrics, engagement velocity, and viewer sentiment.

## How to Run in VS Code

### Method 1: Using VS Code Run and Debug (Recommended)

We have pre-configured a launch profile for VS Code so you can start the application with a single click:

1. Open this workspace in **VS Code**.
2. Press **F5** on your keyboard (or click the **Run and Debug** icon in the Activity Bar on the left, then click the green play button next to **"Start VidiAI Server"**).
3. The server will start, and VS Code will **automatically open your web browser** to the application at [http://localhost:5000](http://localhost:5000).

---

### Method 2: Running via Terminal

If you prefer to start the server manually using the VS Code Terminal:

1. Open the terminal in VS Code: **Terminal > New Terminal** (or press ``Ctrl + ` ``).
2. Start the server by running:
   ```bash
   npm start
   ```
3. Look for the startup message in the terminal:
   ```
   [VidiAI Server] Running at: http://localhost:5000
   ```
4. Hold **Ctrl** (or **Cmd** on macOS) and **click the link** `http://localhost:5000` to open it in your browser.

---

## Technical Details

- **Backend**: Native Node.js HTTP server (Zero-dependency).
- **Frontend**: Single-page application using HTML, CSS, JavaScript, and Chart.js.
- **Port**: Runs on port `5000`.
