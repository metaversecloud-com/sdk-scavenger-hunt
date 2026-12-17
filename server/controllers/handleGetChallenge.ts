import { Request, Response } from "express";
import {
  DroppedAsset,
  errorHandler,
  getBadges,
  getCredentials,
  getUserChallenge,
  getVisitorBadges,
  getConfig,
  Visitor,
} from "../utils/index.js";
import { HuntConfigType } from "../types.js";
import { VisitorInterface } from "@rtsdk/topia";

export const handleGetChallenge = async (req: Request, res: Response) => {
  try {
    const credentials = getCredentials(req.query);
    const { visitorId, urlSlug } = credentials;
    const forceRefreshInventory = req.query.forceRefreshInventory === "true";

    const visitor: VisitorInterface = await Visitor.get(visitorId, urlSlug, { credentials });

    const [{ dataObject }, badges, visitorInventory, userChallenge] = await Promise.all([
      getConfig({ credentials }),
      getBadges(credentials, forceRefreshInventory),
      getVisitorBadges(visitor),
      getUserChallenge(credentials),
    ]);

    const { clues, theme } = dataObject as HuntConfigType;
    // Every player loads this route — never send the answer key. Admins edit it via /config.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { answer: _answer, correctAnswers: _correctAnswers, ...challenge } = (dataObject as HuntConfigType).challenge;

    let cluesFound = 0,
      hasCompletedClues = false,
      hasCompletedChallenge = false,
      totalClues = Object.keys(clues ?? {}).length || 0;

    cluesFound = userChallenge.cluesFound?.length || 0;
    if (cluesFound === totalClues) hasCompletedClues = true;
    hasCompletedChallenge = userChallenge.challengeDone;

    // Fetch leaderboard for admins
    let leaderboard: {
      name: string;
      cluesCollected: number;
      challengeDone: boolean;
      answerAttempts: number;
      profileId: string;
    }[] = [];
    if (visitor.isAdmin) {
      const keyAsset = await DroppedAsset.create(credentials.assetId, urlSlug, { credentials });
      await keyAsset.fetchDataObject();
      const leaderboardData = (keyAsset.dataObject as { leaderboard?: Record<string, string> })?.leaderboard;

      if (leaderboardData) {
        for (const visitorProfileId in leaderboardData) {
          const data = leaderboardData[visitorProfileId];
          const [displayName, cluesCount, done, attempts] = data.split("|");

          leaderboard.push({
            name: displayName,
            cluesCollected: parseInt(cluesCount) || 0,
            challengeDone: done === "true",
            answerAttempts: parseInt(attempts) || 0,
            profileId: visitorProfileId,
          });
        }

        // Sort: challenge done first, then by clues collected descending
        leaderboard.sort((a, b) => {
          if (a.challengeDone !== b.challengeDone) {
            return a.challengeDone ? -1 : 1;
          }
          return b.cluesCollected - a.cluesCollected;
        });
      }
    }

    return res.json({
      success: true,
      badges,
      challenge,
      cluesFound,
      hasCompletedClues,
      hasCompletedChallenge,
      isAdmin: visitor.isAdmin,
      leaderboard,
      theme,
      totalClues,
      visitorInventory,
    });
  } catch (error) {
    return errorHandler({
      error,
      functionName: "handleGetChallenge",
      message: "Error loading challenge.",
      req,
      res,
    });
  }
};
