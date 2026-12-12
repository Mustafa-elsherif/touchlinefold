import { simulate } from "./cup.js";
onmessage = ({ data }) => postMessage(simulate(...data));
