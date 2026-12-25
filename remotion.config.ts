import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setCodec("h264");
Config.setAudioCodec("aac");
Config.setOverwriteOutput(true);
Config.setConcurrency(4);
