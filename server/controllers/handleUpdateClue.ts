import { Request, Response } from "express";
import { DroppedAsset, errorHandler, getCredentials, getConfig } from "../utils/index.js";
import { ClueType } from "../types.js";

const isHttpUrl = (value: string) => {
  try {
    const { protocol } = new URL(value);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
};

export const handleUpdateClue = async (req: Request, res: Response) => {
  try {
    const credentials = getCredentials(req.query);
    const { profileId, urlSlug } = credentials;
    const { assetId, contentUrl, mediaType, linkBehavior, text } = req.body;
    const submittedImgUrl = typeof req.body.imgUrl === "string" ? req.body.imgUrl.trim() : "";

    if (submittedImgUrl && !isHttpUrl(submittedImgUrl)) {
      return res
        .status(400)
        .json({ success: false, message: `Item image must be an http(s) URL. Received: ${submittedImgUrl}` });
    }

    const { dataObject, keyAsset } = await getConfig({ credentials });

    // Only edit assets that belong to this hunt — never an arbitrary dropped asset.
    if (!assetId || !dataObject.clues?.[assetId]) {
      return res.status(404).json({ success: false, message: "Item not found in this scavenger hunt." });
    }

    // An empty submission keeps the item's current image rather than blanking it.
    const imgUrl = submittedImgUrl || dataObject.clues[assetId].imgUrl || "";

    const droppedAsset = await DroppedAsset.create(assetId, urlSlug, { credentials });

    const protocol = process.env.INSTANCE_PROTOCOL;
    const host = req.hostname;
    let BASE_URL = `${protocol}://${host}`;
    if (host === "localhost") BASE_URL = "http://localhost:3001";

    const clueData: ClueType = { id: assetId, text, imgUrl, contentUrl, mediaType, linkBehavior };

    await Promise.all([
      // The public API rejects the call unless one layer is a valid URL, so
      // an empty image leaves the asset's current layers untouched.
      submittedImgUrl ? droppedAsset.updateWebImageLayers("", submittedImgUrl) : Promise.resolve(),
      droppedAsset.updateDataObject(clueData),
      keyAsset.updateDataObject(
        { [`clues.${assetId}`]: clueData },
        { analytics: [{ analyticName: `clueUpdates`, uniqueKey: profileId, profileId, urlSlug }] },
      ),
      droppedAsset.updateClickType({
        clickableLink: `${BASE_URL}/clue`,
        clickableLinkTitle: "Scavenger Hunt",
        clickableDisplayTextDescription: "Scavenger Hunt",
        clickableDisplayTextHeadline: "Scavenger Hunt",
        isOpenLinkInDrawer: linkBehavior === "drawer" || false,
        isForceLinkInIframe: linkBehavior === "modal" || false,
      }),
    ]);

    return res.json({ success: true, text, imgUrl, contentUrl, mediaType, linkBehavior });
  } catch (error) {
    return errorHandler({
      error,
      functionName: "handleUpdateClue",
      message: "Error updating clue.",
      req,
      res,
    });
  }
};
