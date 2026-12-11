import { Request, Response } from "express";
import { errorHandler, getConfig, getCredentials, Visitor } from "../utils/index.js";
import { HuntConfigType } from "../types.js";

export const handleRestartChallenge = async (req: Request, res: Response) => {
  try {
    const credentials = getCredentials(req.query);
    const { profileId, sceneDropId, visitorId, urlSlug } = credentials;

    const visitor = await Visitor.create(visitorId, urlSlug, { credentials });

    await visitor.updateDataObject(
      {
        [`${urlSlug}_${sceneDropId}`]: { challengeDone: false, cluesFound: [], answerAttempts: 0 },
      },
      { analytics: [{ analyticName: "restarts", uniqueKey: profileId, profileId, urlSlug }] },
    );

    // The client replaces its progress state with this response, so totalClues
    // must be the hunt's real item count — 0 renders "not configured yet".
    const { dataObject, keyAsset } = await getConfig({ credentials });
    const { clues } = dataObject as HuntConfigType;
    const totalClues = Object.keys(clues ?? {}).length;

    // Remove the visitor's entry from the leaderboard
    const leaderboardData = (keyAsset.dataObject as { leaderboard?: Record<string, string> })?.leaderboard;
    if (leaderboardData?.[profileId]) {
      delete leaderboardData[profileId];
      await keyAsset.updateDataObject({ leaderboard: leaderboardData }, {});
    }

    return res.json({
      success: true,
      cluesFound: 0,
      hasCompletedClues: false,
      hasCompletedChallenge: false,
      totalClues,
    });
  } catch (error) {
    return errorHandler({
      error,
      functionName: "handleRestartChallenge",
      message: "Error restarting challenge.",
      req,
      res,
    });
  }
};
