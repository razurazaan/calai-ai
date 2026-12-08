import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import User from "../models/User.js";

export const isGoogleConfigured = () =>
  Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

if (isGoogleConfigured()) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: `${(process.env.API_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:5050").replace(/\/$/, "")}/api/auth/google/callback`,
        scope: ["profile", "email"],
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const emailObj = profile.emails?.[0];
          const email = emailObj?.value?.trim().toLowerCase();
          if (!email) return done(new Error("No email from Google"), null);
          if (emailObj.verified === false) return done(new Error("Google email is not verified"), null);

          let user = await User.findOne({ email });

          if (user) {
            if (user.googleId && user.googleId !== profile.id) {
              return done(new Error("This email is linked to a different Google account"), null);
            }
            const providers = Array.isArray(user.authProviders) ? [...user.authProviders] : [];
            if (user.password && !providers.includes("email")) providers.push("email");
            if (!providers.includes("google")) providers.push("google");

            user.googleId = profile.id;
            user.authProviders = providers;
            user.emailVerified = true;
            await user.save();
            return done(null, user);
          }

          // New user from Google - create account (email already verified by Google)
          user = await User.create({
            name: profile.displayName || "User",
            email,
            googleId: profile.id,
            authProviders: ["google"],
            emailVerified: true,
            signupPlatform: "web",
          });

          return done(null, user);
        } catch (err) {
          done(err, null);
        }
      }
    )
  );
}

export default passport;