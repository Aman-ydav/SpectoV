import mongoose from "mongoose";
import { env } from "./env.js";

mongoose.set("strictQuery", true);

export async function connectDB() {
    mongoose.connection.on("disconnected", () => console.warn("[db] MongoDB disconnected"));
    mongoose.connection.on("reconnected", () => console.info("[db] MongoDB reconnected"));

    await mongoose.connect(env.MONGODB_URI, {
        serverSelectionTimeoutMS: 10_000,
        maxPoolSize: 10,
    });
    console.info(`[db] Connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
}

export async function disconnectDB() {
    await mongoose.connection.close();
}
