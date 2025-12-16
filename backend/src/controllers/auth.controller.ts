import type { Request, Response } from "express";
import bcrypt from "bcryptjs";
import prisma from "../utils/prisma.js";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";

dotenv.config();

export const registerUser = async (req: Request, res: Response) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      res.status(400).json({ message: "please fill all the required details" });
      return;
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });

    if (existingUser) {
      res.status(400).json({ message: "User is already created" });
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
      },
    });

    res.status(200).json({
      message: "User registered successfully",
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
      },
    });
  } catch (error) {
    console.log("error in registering the user", error);
    res.status(400).json({ message: "error in user registration" });
  }
};

export const refreshToken = async (req: Request, res: Response) => {
  try {
    const { id, email, password } = req.body;

    const existingUser = await prisma.user.findUnique({ where: { email } });

    if (!existingUser) {
      res.status(400).json({ message: "User not found" });
      return;
    }

    const payload = {
      userId: existingUser.id,
      email: existingUser.email,
    };

    const refreshSecret = process.env.REFRESHTOKEN_SECRET;
    if (!refreshSecret) {
      throw new Error("REFRESHTOKEN_SECRET is not defined");
    }

    const refreshToken = await jwt.sign(payload, refreshSecret, {
      expiresIn: "24h",
    });

    res
      .status(200)
      .json({ message: "token refreshed successfully", refreshToken });
  } catch (error) {
    console.log("error in refreshing token");
    res.status(400).json({ message: "error in refreshing token", error });
  }
};

export const loginUser = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ message: "all the fields are mandatory" });
      return;
    }

    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      res.status(400).json({ message: "user is not valid, please signin" });
      return;
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      res
        .status(400)
        .json({ message: "password is not valid, please check and try again" });
      return;
    }

    const payload = {
      userId: user.id,
      email: user.email,
    };

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error("JWT_SECRET is not defined");
    }

    const token = jwt.sign(payload, secret, {
      expiresIn: "24h",
    });

    const refreshSecret = process.env.REFRESHTOKEN_SECRET;
    if (!refreshSecret) {
      throw new Error("REFRESHTOKEN_SECRET is not defined");
    }

    const refreshTokenValue = jwt.sign(payload, refreshSecret, {
      expiresIn: "24h",
    });

    res.cookie("refreshToken", refreshTokenValue, {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      maxAge: 24 * 60 * 60 * 1000,
    });

    res.status(200).json({
      message: "logged in successfuly",
      token,
      user: {
        id: user.id,
        email: user.email,
        password: user.password,
      },
    });
  } catch (error) {
    console.log("error while logging in user", error);
    res.status(400).json({ message: "error while logging in user", error });
  }
};

export const logoutUser = async (req: Request, res: Response) => {
  const getTokenFromCookies = (req: Request) => {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith("Bearer")) {
      let token;
      try {
        token = authHeader.split(" ")[1];
        if (!token) throw new Error("No token found");
        const secret = process.env.JWT_SECRET;
        if (!secret) throw new Error("JWT_SECRET is not defined");
        jwt.verify(token, secret);
        return token;
      } catch (error: any) {
        console.log("token verification error: ", error.message);
        if (error instanceof jwt.TokenExpiredError) {
          res.status(401).json({ message: "token expired" });
        } else {
          res.status(401).json({ message: "Not authoried, token failed" });
        }
      }
    }
  };
  try {
    const token = getTokenFromCookies(req);
    console.log(`logout request received, token found in cookies: ${!!token}`);
    //logic to delete the token present for user to logout the user
    res.clearCookie("token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
    });
    res.status(200).json({ message: "logout succesful, cookie invaliated" });
  } catch (error) {
    console.log("unable to remove the token , logout user unsuccessful", error);
    res.status(400).json({
      message: "unable to remove the cookie and ogout the user",
      error,
    });
  }
};
