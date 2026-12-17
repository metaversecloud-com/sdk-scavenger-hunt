import { Request, Response } from "express";
import { errorHandler, getCredentials, getConfig } from "../utils/index.js";
import { DroppedAsset } from "../utils/topiaInit.js";

export const handleRemoveClue = async (req: Request, res: Response) => {
  try {
    const credentials = getCredentials(req.query);
    const { urlSlug } = credentials;
    const { clue } = req.body;

    if (!clue?.id) {
      return res.status(400).send({ success: false, message: "The clue asset id is missing." });
    }

    const { dataObject, keyAsset } = await getConfig({ credentials });

    const clues = dataObject.clues;
    // Only delete assets that belong to this hunt — never an arbitrary dropped asset.
    if (!clues?.[clue.id]) {
      return res.status(404).send({ success: false, message: "Item not found in this scavenger hunt." });
    }
    delete clues[clue.id];

    await keyAsset.updateDataObject({ clues }, {});

    const droppedAsset = DroppedAsset.create(clue.id, urlSlug, { credentials });
    await droppedAsset.deleteDroppedAsset();

    return res.send({ clues, success: true });
  } catch (error) {
    return errorHandler({
      error,
      functionName: "handleRemoveClue",
      message: "Error removing clue.",
      req,
      res,
    });
  }
};
