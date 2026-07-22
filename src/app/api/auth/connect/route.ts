import { NextResponse } from "next/server";
import { createGmailConnectUrl } from "@/lib/composio";
import { formatComposioError, getComposioUserId } from "@/lib/env";

export async function POST() {
  try {
    const userId = getComposioUserId();
    const connectUrl = await createGmailConnectUrl(userId);

    return NextResponse.json({ connectUrl });
  } catch (error) {
    return NextResponse.json(
      { error: formatComposioError(error) },
      { status: 500 },
    );
  }
}
