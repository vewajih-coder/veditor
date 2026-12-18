import {Config} from '@remotion/cli/config';

Config.setVideoImageFormat('jpeg');
Config.setOverwriteOutput(true);
// Footage and audio live in ./public so <OffthreadVideo src={staticFile(...)}> can find them.
Config.setPublicDir('./public');
