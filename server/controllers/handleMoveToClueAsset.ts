import { Request, Response } from "express";
import { errorHandler, getConfig, getCredentials } from "../utils/index.js";
import { Visitor, DroppedAsset } from "../utils/topiaInit.js";

export const handleMoveToClueAsset = async (req: Request, res: Response) => {
  try {
    const credentials = getCredentials(req.query);
    const { urlSlug, visitorId } = credentials;
    const { clue } = req.body;

    if (!clue?.id) {
      return res.status(400).send({ success: false, message: "The clue asset id is missing." });
    }

    const { dataObject } = await getConfig({ credentials });
    if (!dataObject.clues?.[clue.id]) {
      return res.status(404).send({ success: false, message: "Item not found in this scavenger hunt." });
    }

    const [droppedAsset, visitor] = await Promise.all([
      DroppedAsset.get(clue.id, urlSlug, { credentials }),
      Visitor.create(visitorId, urlSlug, { credentials }),
    ]);

    if (!droppedAsset.position) {
      return res.status(400).send({ success: false, message: "The clue asset was not found" });
    }

    await visitor.moveVisitor({ shouldTeleportVisitor: false, x: droppedAsset.position.x, y: droppedAsset.position.y });

    return res.send({ success: true });
  } catch (error) {
    return errorHandler({
      error,
      functionName: "handleMoveToClueAsset",
      message: "Error moving to clue.",
      req,
      res,
    });
  }
};
