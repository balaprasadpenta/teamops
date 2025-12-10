import express from "express";
import http from "http";
import { Server } from "socket.io";
import cors from "cors";

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(cors());
app.use(express.json());

io.on("connection", (socket) => {
  console.log("user connected :" + socket.id);
});

app.get("/", (req, res) => res.send("Teamops backend is running"));

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Backend is running on ${PORT}`));
