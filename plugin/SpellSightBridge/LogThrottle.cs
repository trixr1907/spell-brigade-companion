using System;
using System.Collections.Generic;

namespace SpellSightBridge;

// Schreibt pro Schlüssel höchstens alle 5 Sekunden eine Warnung, damit ein Fehler
// im Tick nicht jeden Frame das Log flutet.
public static class LogThrottle
{
    private const long IntervalMs = 5000;
    private static readonly Dictionary<string, long> LastWrite = new();
    private static readonly object Gate = new();

    public static void Warn(string key, string message)
    {
        var now = Environment.TickCount64;
        lock (Gate)
        {
            if (LastWrite.TryGetValue(key, out var last) && now - last < IntervalMs)
            {
                return;
            }
            LastWrite[key] = now;
        }

        Plugin.Log?.LogWarning(message);
    }
}