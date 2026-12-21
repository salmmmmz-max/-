import {checkRequest} from "./score.mjs";
import head from "./cloud.json";
export const dynamic="force-dynamic";
export function POST(request: Request) {return checkRequest(request,head)}

