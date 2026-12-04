import { createServer } from "node:http";
import { route } from "./routes.ts";

createServer(route).listen(Number(process.env.PORT ?? 8080));
