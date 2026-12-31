declare global {
  namespace Express {
    interface Request {
      /** Set by the requireAuth middleware. */
      user?: { id: string };
      /** Set by the requireHousehold middleware. */
      householdId?: string;
      /** Which phone is asking, set by the same middleware. */
      deviceHash?: string;
    }
  }
}

export {};
