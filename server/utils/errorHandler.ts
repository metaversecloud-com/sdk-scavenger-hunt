export const errorHandler = ({
  error,
  functionName,
  message,
  req,
  res,
}: {
  error: any;
  functionName: string;
  message: string;
  req?: any;
  res?: any;
}) => {
  try {
    if (process.env.NODE_ENV === "development") console.log("❌ Error:", error);

    const reqQueryParams = req?.query;
    if (reqQueryParams?.interactiveNonce) delete reqQueryParams.interactiveNonce;

    console.error(
      JSON.stringify({
        errorContext: {
          message,
          functionName,
        },
        requestContext: {
          requestId: req?.id,
          reqQueryParams,
          reqBody: req?.body,
        },
        error: JSON.stringify(error, Object.getOwnPropertyNames(error)),
      }),
    );

    if (res && !res.headersSent) {
      // Error instances serialize to {} — send their message (and any SDK/public-API detail) explicitly.
      const errorMessage =
        error?.data?.errors?.[0]?.message || error?.data?.message || error?.message || (typeof error === "string" ? error : undefined);
      const isCredentialError =
        typeof errorMessage === "string" &&
        (errorMessage.startsWith("Missing required body parameters") || errorMessage === "Provided public key does not match");
      const status = isCredentialError ? 401 : error?.status || 500;
      return res.status(status).send({ error: { message: errorMessage }, message, success: false });
    }
    return { error };
  } catch (e) {
    console.error("❌ Error printing the logs", e);
    if (res && !res.headersSent) return res.status(500).send({ error: e, message, success: false });
    return { error: e };
  }
};
