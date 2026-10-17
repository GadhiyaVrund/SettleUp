import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import errorMiddleware from "./middleware/error.middleware.js";
import ApiError from "./utils/apiError.js";

const app = express();

app.disable("x-powered-by");
app.use(cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
}));

app.use(helmet());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

import routes from "./routes/index.js";

app.use("/api/v1", routes);
app.use((req, _res, next) => {
  next(
    new ApiError(
      404,
      "The requested endpoint does not exist",
      "ROUTE_NOT_FOUND",
      { method: req.method, path: req.path },
    ),
  );
});
app.use(errorMiddleware);

export default app;
