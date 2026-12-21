// Minimal WebAssembly smoke test for a real LYNX SHARE core data type.
#include "core/Song.h"
#include "core/Scheduler.h"
#include "core/MidiGenerateOptions.h"

static_assert(lynx::ppq == 960);
static_assert(lynx::ticksPerStep == 240);

extern "C" float lynx_web_default_shape_level()
{
    const lynx::midigen::ShapeOptions options;
    return options.levels[lynx::midigen::ShapeOptions::levelCount - 1];
}
