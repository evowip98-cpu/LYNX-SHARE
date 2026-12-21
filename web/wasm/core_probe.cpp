// Minimal WebAssembly smoke test using the real LYNX SHARE song model.
#include "core/Song.h"
#include "core/Scheduler.h"

static_assert(lynx::ppq == 960);
static_assert(lynx::ticksPerStep == 240);

extern "C" double lynx_web_default_tempo()
{
    const lynx::Song song;
    return song.bpm;
}
