import { NextFunction, Request, Response } from "express";
import { VisitorInterface } from "@rtsdk/topia";
import { errorHandler } from "./errorHandler.js";
import { getCredentials } from "./getCredentials.js";
import { Visitor } from "./topiaInit.js";

// Route guard for admin-only endpoints. Session credentials come from the
// drawer URL, so any player can replay them — the visitor's isAdmin flag
// (resolved server-side by the public API) is the only trustworthy check.
export const requireAdmin = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const credentials = getCredentials(req.query);
    const visitor: VisitorInterface = await Visitor.get(credentials.visitorId, credentials.urlSlug, { credentials });
    if (!visitor.isAdmin) {
      return res.status(403).json({ success: false, message: "Admin access required." });
    }
    return next();
  } catch (error) {
    return errorHandler({
      error,
      functionName: "requireAdmin",
      message: "Error verifying admin access.",
      req,
      res,
    });
  }
};
