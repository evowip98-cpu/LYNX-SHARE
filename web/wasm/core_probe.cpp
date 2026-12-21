// Compile-only probe for the real, JUCE-free LYNX core headers.
// This deliberately does not instantiate the full renderer or link desktop subsystems.
#include "core/Song.h"
#include "core/Scheduler.h"

static_assert(lynx::ppq == 960);
static_assert(lynx::ticksPerStep == 240);

int main()
{
    lynx::Song song;
    (void) song;
    return 0;
}
