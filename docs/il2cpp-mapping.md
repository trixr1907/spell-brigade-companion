# IL2CPP-Mapping: The Spell Brigade (verifiziert)

Quelle: `BepInEx/interop/Runtime.dll` der lokal installierten Version
`v1.0.2.16727`, ausgelesen mit `tools/inspect-interop/`. Jedes Symbol unten
stammt aus einer Ausgabe dieses Werkzeugs. Nichts ist geschätzt.

Legende:
- **verifiziert**: Name und Signatur wurden ausgelesen.
- **offen**: Der Datenpunkt fehlt oder die Ausgabe war abgeschnitten. Er wird nicht
  implementiert, bevor er nachgelesen ist.
- **host-only**: Der Wert existiert nur auf dem Host. Clients erhalten ihn nicht.
- **unavailable**: Der Wert ist aus dem Interop-Code nicht lesbar.

## Enums

| Typ | Werte (verifiziert) |
|---|---|
| `ElementType` | None=0, Fire=1, FireDouble=2, Lightning=3, LightningDouble=4, FireLightning=5, Acid=6, AcidDouble=7, AcidFire=8, AcidLightning=9, Ice=10, IceDouble=11, FireIce=12, AcidIce=13, IceLightning=14, Dark=15, DarkDouble=16, DarkFire=17, DarkLightning=18, AcidDark=19, DarkIce=20 |
| `PlayerStatus` | Down=0, Alive=1, Respawning=2 |
| `RunEndReason` | HostQuit=0, Disconnect=1, AllPlayersDied=2, BossDefeated=3 |
| `RunState` | IsSuccessful=0, IsFailure=1, IsAbandoned=2 |
| `StoreGenerationType` | Improvement=0, NewSpell=1, Infusion=2, Variant=3, Artifact=4 |
| `ImprovementType` | CharacterImprovement=0, SpellImprovement=1, SpellInfusion=2, SpellVariant=3 |
| `HealthDepletionState` | Active=0, Pending=1, Depleted=2 |
| `StatModifiersType` | Static=0, Starting=1 |
| `FinalUpgradeType` | ReviveSpeed=0 … FireRate=19 (20 Werte, vollständig ausgelesen) |
| `SpellType` | Orb=0, Boomerang=1, EnergyZone=2, Laser=3, Proximity=4, Shotgun=5, Rifle=6, Smg=7, Trail=8, BombLauncher=9, FallingStar=10, Mine=11, Fence=12, Beam=13, Arrow=14, Plant=15, Summon=16, Slash=17, Meteor=18, Book=19, Bell=20 |
| `SpellTargetType` | Werte bis mindestens 55 (0–55), u. a. Gegnertypen wie Crabling, FleshCrab, Snipjaw, Crablodon, Spitter; Bosse/Magier wie Reginald, WizardKing, Ludwig, Hydra, Hoarder. Vollständige Liste ist **offen**. Belegt sind nur: Crabling=2, FleshCrab=3, Snipjaw=5, Crablodon=9, Spitter=10, Reginald=31, Ludwig=35, WizardKing=38, Hydra=47, HydraHealer=49, SpitterSpread=52, Hoarder=55. |
| `StatType` | Damage=0, Range=1, FireRate=2, Speed=3, LifeTime=4, DamageTickRate=5, Size=6, MovementSpeed=7, MaxHealth=8, Luck=9, XPGain=10, PickupRadius=11, CriticalChance=12, CriticalDamage=13, Armor=14, Dodge=15, HealthRegeneration=16, Rerolls=17, ReviveSpeed=18, Revives=19, Projectiles=20, HealOnDodge=22, HealOnLevelUp=23, DropChance=24, TerrainSpeedMultiplier=25, HitboxSizeMultiplier=26, ElementWeaknessMultiplier=27, ElementStrengthMultiplier=30, HealingMultiplier=33, XPGainOnDamageTaken=34, HealthPotionAmountMultiplier=35, ReviveZoneSize=36, GoldGain=37, HealthPercentageOnRevive=38, Bans=39, Pins=40. Die Werte 21, 28, 29, 31 und 32 kommen in keiner gespeicherten Ausgabe vor und bleiben **offen**. |
| `GameplayStatType` | DamageTaken=0, Deaths=1, TeammateDamageDealt=2, EnemyDamageDealt=3, TeammateKills=4, EnemyKills=5, TeammatesRevived=6, RevivesUsed=7, SpellImprovements=8, SpellInfusions=9, ExperienceCollected=10, ObjectiveContribution=11, HealingDone=12 (vollständig) |

## Schaden & Kampfereignisse

- `DamageInfo : Il2CppSystem.Object`
  - `ElementType Element { get; set; }`
  - `float Damage { get; set; }`
  - `Nullable<Vector3> Direction { get; set; }`
  - `float EffectiveDamageDone { get; set; }`
  - `bool IsFromEnemy()`
- `PlayerDamageInfo : DamageInfo`
  - `float CriticalChance`, `float CriticalDamage`
  - `ulong OwnerClientId { get; }`
- `PlayerSpellDamageInfo : PlayerDamageInfo`
  - `SpellType Spell { get; }`
  - `float HealingMultiplier { get; set; }`
  - `Guid SpellId { get; set; }`
- `PlayerExplosionDamageInfo : ExplosionDamageInfo` (`ulong OwnerClientId { get; }`)
- `DamageDealtEventArgs : LocalEventArgs`
  - `SpellTargetType SpellTargetType { get; }`
  - `PlayerDamageInfo PlayerDamageInfo { get; }`
  - `float DamageDealt { get; }`
  - `float CurrentHealth { get; }`
  - `bool HitIsCritical { get; }`
- `OnEnemyDamageDealtEventData`: `ulong DamageSourceClientId { get; }`, `float Damage { get; }`
- `OnTeammateDamageDealtEventData`: `ulong DamageSourceClientId { get; }`, `float Damage { get; }`
- `FriendlyFireDamageTakenEventArgs : LocalEventArgs`
  - `bool WillHealBecauseOfVariant { get; set; }` (verifiziert; zugehöriger Variant-Wert `SpellVariant.FriendlyFireHealsInstead = 5`)
- `HealthContainer : NetworkBehaviour` (verifiziert, Dump `sb-members-health.txt`)
  - `float MaxHealth { get; }`, `float CurrentHealth { get; }` (nur get, berechnete Werte)
  - `NetworkVariable<float> SyncedMaxHealth { get; set; }`, `NetworkVariable<float> SyncedCurrentHealth { get; set; }`
  - `float OneShotDamage { get; set; }`
  - `Action<HealthContainer> OnAnyHealthDepleted { get; set; }`
  - `Action<float, float> OnHealthChanged { get; set; }`, `Action<float, float> OnHealthRemoved { get; set; }`
  - `Action<float, DamageInfo> OnHealthLostOnOwner { get; set; }`, `Action<bool, DamageInfo> OnHealthDepleted { get; set; }`
  - weitere Felder (u. a. `DamageResistance`, `LastDamageInfo`, `DepletionState`) sind im Dump belegt, aber hier nicht einzeln gelistet.

Friendly Fire: Die Klasse `FriendlyFireDamageTakenEventArgs` existiert, wird aber nicht genutzt.

### combat_event-Hooks (Welle 2, verifiziert im Interop-Dump `sb-all-runtime.txt`)

- `EnemyHealthContainer : HealthContainer`
  - `void TakeDamage(float amount, DamageInfo damageInfo, bool hitIsCritical)` (einzige Ueberladung)
  - `void RecordEnemyDamageDealt(float amount, DamageInfo damageSource)` (nicht gehookt)
- `PlayerHealthContainer : HealthContainer`
  - `void TakeDamage(float amount, DamageInfo damageSource, bool hitIsCritical)` (einzige Ueberladung)
- Parameternamen weichen ab, die Postfixe binden daher ueber `__0`, `__1`, `__2` (`CombatHook.cs`).
- Ableitung im Plugin:
  - `kind = "damage"`: `PlayerDamageInfo` trifft `EnemyHealthContainer`.
  - `kind = "friendly_fire"`, `isFriendlyFire = true`: `PlayerDamageInfo` trifft `PlayerHealthContainer`;
    `targetId = NetworkBehaviour.OwnerClientId` des Opfers.
  - `sourceId = PlayerDamageInfo.OwnerClientId`, `spell = PlayerSpellDamageInfo.Spell`,
    `element = DamageInfo.Element`, `isCrit = hitIsCritical`, `amount` = an TakeDamage uebergebener Wert.
  - Verworfen: Quellen ohne `PlayerDamageInfo` (Gegner/Umgebung, keine ClientId) und Selbsttreffer.
- Unbelegt, bleibt `unavailable`: `isDot`, `isBoss`, `targetType`, `pos`.
- **Offen:** Ob `amount` vor oder nach Ruestung/Immunitaet liegt und ob `EffectiveDamageDone` im Postfix
  gesetzt ist. Ob `TakeDamage` auf jedem Client oder nur auf dem Host laeuft.

### Radar / tick_delta (Welle 2, Stand)

- `Enemy : NetworkBehaviour` mit statischer Liste `List<Enemy> AllEnemies { get; }`.
- `struct EnemyMovementSnapshot`: `ushort EnemyId`, `ushort Tick`, `Vector3 Position`, `Quaternion Rotation`.
- Keine Spiel-Hilfsmethode fuer Vector3 -> Vector2 (Suche nach XZ/Flatten/ToVector2 ohne Treffer).
  Positionen liegen seit schemaVersion 4 im Runtime-Dump vor (siehe unten).
- Radar-Kandidaten (Typdeklarationen verifiziert in `sb-all-runtime.txt`, Zeilennummern dort):
  | Schema-`kind` | Typ | Basis | Zeile | Statische Liste |
  |---|---|---|---|---|
  | `artifact` | `ArtifactPickUp` | `Unity.Netcode.NetworkBehaviour` | 1824 | keine gefunden |
  | `artifact` (Truhe) | `ArtifactChestWithPickup` | `Unity.Netcode.NetworkBehaviour` | 1405 | keine gefunden |
  | `potion` (Annahme ungeprueft) | `HealthPickup` | `Unity.Netcode.NetworkBehaviour` | 26332 | keine gefunden |
  | `magnet` | `MagnetPickup` | `Unity.Netcode.NetworkBehaviour` | 36014 | keine gefunden |
  | `boss` | `EndBossObjective` | `Unity.Netcode.NetworkBehaviour` | 18200 | keine gefunden |
  | (kein Schema-kind) | `ExperienceOrb` | `UnityEngine.MonoBehaviour` | 21559 | `List<ExperienceOrb> AllOrbs { get; }` (21650) |
  | (kein Schema-kind) | `SpellTarget` | `Unity.Netcode.NetworkBehaviour` | 61963 | `List<SpellTarget> AllSpellTargets { get; }` (62038) |
- `Objective` ist ein `enum` (Zeile 42015). `ObjectiveDeterminer.AllObjectives` (42485) liefert
  `List<Objective>`, also Enum-Werte ohne Position. Fuer `kind = "objective"` ist damit keine
  Positionsquelle belegt.
- `scroll` und `revive_core`: kein passender Typ belegt -> `unknown`.
- Fuer Pickups ohne statische Liste waere eine Suche per `Object.FindObjectsOfType` noetig; das ist
  pro Tick zu teuer und nicht verifiziert. Bleibt offen.
- Spielerposition: `GameplayPlayerIdentity.CurrentPlayerPosition` (Property mit Getter, Zeile 25030).
  Seit Commit `7684b90` schreibt der RuntimeDumper sie als `players[].position` (schemaVersion 4).
- **Achsenzuordnung belegt:** `spellsight-runtime-dump.json` (schemaVersion 4, 2026-12-08 19:37)
  enthaelt 21 Proben `players[].position`. In allen 21 ist `y = 0`, nur `x` und `z` aendern sich
  (z. B. Zeilen 314-318 und 2834-2838). Mapping: `Vec2 { x = pos.x, y = pos.z }`.
- `tick_delta` wird gesendet (nur bei Aenderung, `DeltaEncoder.AppendTickDelta`):
  - `players[].pos` aus `GameplayPlayerIdentity.CurrentPlayerPosition`.
  - Pickups und `EndBossObjective` ueber lesende Spawn-/Despawn-Postfixe (`PickupHooksActive`, `BossHooksActive`).
  - `artifact` aus `ArtifactChestWithPickup`: lesende Postfixe auf `OnNetworkSpawn`/`OnNetworkDespawn`
    (Zeilen 1480-1487), Position ueber Getter `Transform`, aufgesammelte Truhen per `hasBeenPickedUp` gefiltert.
  - `enemy` aus `Enemy.AllEnemies` (Zeilen 18509/18555), Position ueber `transform.position`.
    Gesendet werden hoechstens 64 Gegner mit dem kleinsten Abstand zum naechsten Spieler. Diese
    Grenze ist eine eigene Festlegung, sie stammt nicht aus dem Dump.
  - `hpFraction` fuer Gegner bleibt leer: kein HP-Getter auf `Enemy` belegt.
  - `objective`, `scroll`, `revive_core`: weiterhin keine Positionsquelle belegt -> `unknown`.

## Spieler

- `GameplayPlayer : NetworkBehaviour`
  - `PlayerHealthContainer HealthContainer { get; }`
  - `SpellTarget SpellTarget { get; }`
  - `PlayerMotor PlayerMotor { get; }`
  - Events: `OnSpawned`, `OnLocalSpawned`, `OnDespawned`, `OnLocalDespawned` (je `Action<GameplayPlayer>`)
- `GameplayPlayerIdentity : NetworkBehaviour`
  - `NetworkVariable<PlayerStatus> Status { get; set; }`
  - `PlayerStats stats { get; set; }`, `SpellEquipper spellEquipper { get; set; }`
  - `string displayName { get; set; }`, `Color PlayerColor { get; set; }`
  - `int RevivesPerformed { get; set; }`
  - `CharacterResource Character { get; set; }`
  - `ulong OwnerClientId { get; }` (explizite Interface-Implementierung `IGameplayPlayerIdentity`)
  - `Action<PlayerStatus> OnStateChanged`, `Action<GameplayPlayerIdentity> OnPartyPlayerAdded / OnPartyPlayerRemoved`
- `GameplayPlayerManager`
  - `List<GameplayPlayerIdentity> Identities { get; }`
  - `IGameplayPlayerIdentity LocalIdentity { get; }`
  - `List<GameplayPlayer> TargetablePlayers { get; }`, `List<GameplayPlayer> AlivePlayers { get; }`
  - `List<PlayerGhost> PlayerGhosts { get; }`, `List<PlayerRespawner> PlayerRespawners { get; }`
- `SpellEquipper : NetworkBehaviour`
  - `Action<SpellType> OnSpellEquipped { get; set; }`
  - `PlayerStats stats { get; set; }`
  - `void EquipSpell(SpellType spell)`
- Host/Client-Erkennung (verifiziert über `Unity.Netcode.NetworkManager` und `Unity.Netcode.NetworkBehaviour`, Namespace `Unity.Netcode`):
  - `NetworkManager.Singleton { get; }`, `NetworkManager.IsHost { get; }`, `NetworkManager.IsServer { get; }`, `NetworkManager.IsClient { get; }`, `NetworkManager.IsListening { get; set; }`
  - `NetworkManager.LocalClientId { get; }` (`ulong`), `NetworkManager.ConnectedClientsIds { get; }` (`IReadOnlyList<ulong>`)
  - `NetworkBehaviour.IsHost { get; }`, `NetworkBehaviour.IsServer { get; }`, `NetworkBehaviour.IsClient { get; }`, `NetworkBehaviour.IsOwner { get; }`, `NetworkBehaviour.OwnerClientId { get; }`, `NetworkBehaviour.IsSpawned { get; }`

## Spell-Werte

- `SpellAttributes : Il2CppSystem.Object`
  - `int Level`, `ElementType Element`, `int AmountOfInfusions`
  - `float TotalPerformedDamage`, `float StartTime`, `float TotalTime { get; }`, `float Dps { get; }`
  - `float GetValue(StatType statType)`
  - `void AddPerformedDamage(float performedDamage)`
- `SpellImprovementsTracker`: `int spellImprovements`, `float GetStatValue()`, `GameplayStatType GetStatType()`
- `SpellInfusionsTracker : Il2CppSystem.Object`: `int spellInfusions { get; set; }`, `ulong trackerClientId { get; set; }`, `float GetStatValue()`, `GameplayStatType GetStatType()`, `void OnSpellInfused(OnSpellInfusedEventData eventData)`
- Diminishing Returns (verifiziert über `Runtime.dll`, Klasse `CharacterRankProgression : Il2CppSystem.Object`):
  - `float DiminishingReturnsThreshold { get; set; }`
  - `float DiminishingReturnsMinimumMultiplier { get; set; }`
  - `float DiminishingReturnsMaximumMultiplier { get; set; }`
  - `float DiminishingReturnsDecayFactor { get; set; }`
  - `float CalculateDiminishingReturnsMultiplier(float minutesPlayed)`
  - Die Formel im Methodenkörper ist **unavailable**: Die Interop-Stubs enthalten keinen Körper.
  - Die Konfigurationswerte (Threshold, Min/Max, DecayFactor) sind **unavailable**: UnityPy kann die MonoBehaviour-Typetrees nicht lesen (`Expected to read 72 bytes, but only read 44 bytes`).
  - Ob diese Funktion dem Soft-Cap einzelner Stats entspricht, ist **offen**. Die Namen stammen aus `global-metadata.dat`, die Zuordnung ist nicht belegt.
- DPS-Formel und additive/multiplikative Regeln: **offen**. Sie kommen aus `SpellAttributes.GetValue` und `StatCalculationType`. Die Methodenkörper sind in den Stubs nicht enthalten.

## Run, Level, Store, Challenges

- `NetworkSingleton<T>` (Typ `NetworkSingleton\`1` in `Runtime.dll`, Dump mit `tools/inspect-interop`, Muster `^NetworkSingleton`): `static T Instance { get; }` (Getter öffentlich, Setter privat). Die Abfrage `RunManager.Instance` nutzt diese geerbte Property.
- `NetworkVariable<T> : NetworkVariableBase` (Typ `Unity.Netcode.NetworkVariable\`1` in `Unity.Netcode.Runtime.dll`, Dump mit `tools/inspect-interop`, Muster `NetworkVariable`): `T Value { get; set; }` (Getter und Setter öffentlich), `Action<T, T> OnValueChanged { get; set; }`. Die Property `Value` wird in `StateReader.cs` gelesen.
- `RunManager : NetworkSingleton<RunManager>`
  - `NetworkVariable<int> CurrentWave`, `NetworkVariable<int> CycleNumber`
  - `Action<int> OnCycleStarted`
  - `bool runHasStarted { get; set; }` (verifiziert)
  - `float currentRunTimeInSeconds { get; set; }`, `float currentCycleTimeInSeconds { get; set; }`, `float currentProgress { get; set; }`
  - `int GetCurrentWave()`, `int GetCurrentCycle()`, `float GetCurrentRunTimeInSeconds()`, `float GetCurrentProgress()`
  - Quelle: `Runtime.dll`, Typ `RunManager`, geprüft mit `tools/inspect-interop` (Typ-Dump ohne Methodenkörper). Die Sichtbarkeit der Setter steht im Dump nicht.
- `PartyLevelManager : NetworkSingleton<PartyLevelManager>`
  - `int level { get; set; }`, `NetworkVariable<float> currentExperience`
  - `Action OnLevelUp`, `Action<PartyLevelState> OnExperienceChanged`
- `StoreManager : NetworkSingleton<StoreManager>`
  - `Action OnEnterStore`, `Action OnExitStore`, `Action OnStoreNotRerolled`
  - `IEnumerator EnterSequenceWithExplicitStoreItems(StoreGenerationType storeType, List<StoreItem> storeItems)`
  - `bool HasPlayersLeftToChoose()`, `int GetPlayersLeftToChooseCount()`, `bool IsPlayerLeftToChoose(ulong clientId)`
  - `IReroller GetReroller()`, `void UseReroll()`
  - Die Store-Auswahl-Mitglieder (Draft-Zustand, angebotene Karten) sind nur teilweise gelesen. **Offen:** welche Felder die angebotenen Items enthalten.
- `StoreItem`
  - `string TitleEntry`, `string DescriptionEntry`, `int BanCost`, `int PinCost` (je `get`)
  - `bool IsEquivalentIgnoringRarity(StoreItem)`, `bool CanBeBanned()`, `bool CanBePinned()`
- Untertypen: `ArtifactItem`, `CharacterImprovementItem` (`float statLimitForOffer`), `SpellImprovementItem` (`SpellConfiguration Configuration`), `SpellInfusionData` (`ElementType Element`, `SpellConfiguration Configuration`)
- `ChallengeManager : Il2CppSystem.Object` (Runtime.dll, per `tools/inspect-interop` gelesen)
  - `Action<ChallengeId> OnChallengeCompleted { get; set; }` (zusätzlich `add_`/`remove_OnChallengeCompleted`)
  - `Dictionary<ChallengeId, ChallengeProgress> ProgressForChallenges { get; }`
  - `Dictionary<ChallengeId, ChallengeConfiguration> ConfigurationForChallenges { get; }`
  - `Dictionary<ChallengeKey, ChallengeProgress> LegacyProgressForChallenges { get; }`
  - `int TotalChallengeAmount { get; }`
  - Lesend: `bool IsCompleted(ChallengeId challenge)`, `float GetProgress(ChallengeId challenge)`, `float GetLegacyProgress(ChallengeKey challenge)`
  - **Verboten für das Plugin (schreibend):** `ProgressChallenge(ChallengeId, int)`, `SetChallengeProgress(...)`, `SetChallengeCompleted(...)`, `GetOrCreateChallengeProgress(ChallengeId)` (legt Einträge an), `SetProgressForChallenges(...)`, `SetLegacyProgressForChallenges(...)`, `ResolveStuckCompletedChallenges()`, `CompleteAllChallenges()`, `CompleteAllChallengesForCharacters()`, `CompleteOutfitChallengesExcluding(...)`, alle `set_*`.
  - **Offen:** Wertebereich von `GetProgress` (Anteil 0–1 oder absolut). Wird über den Runtime-Dump geklärt. Auch offen: wie das Plugin die Instanz erreicht, denn `ChallengeManager` ist kein `NetworkSingleton`.
- `ChallengeProgress : Il2CppSystem.Object`
  - `int Value { get; }`, `bool IsCompleted { get; }` (Setter vorhanden, für das Plugin verboten)
- `ChallengeConfiguration : UnityEngine.ScriptableObject` (Runtime.dll, per `tools/inspect-interop` gelesen)
  - Lesend: `ChallengeId Id`, `ChallengeType Type`, `int TargetValue`, `List<Parameter> ChallengeParameters`, `ChallengeCategory Category`, `int Order`, `Sprite Icon`, `bool HasReward`, `RewardConfiguration Reward`, `bool IsCompletedForShowcaseEnvironment`, `bool IsIncludedInDemo`, `bool IsComingSoon`, `bool Disabled`, `bool IsSteamAchievement`, `bool IsPlaystationTrophy`, `string DescriptionEntry` (nur `get`)
  - Lesende Methoden: `bool GetIsComingSoon()`, `bool GetIsIncludedInDemo()`, `bool IsLockedByProgression()`, `float GetTargetValue()`, `bool IsBinaryChallenge()`
  - Setter vorhanden, für das Plugin verboten.
  - Als `ScriptableObject` ist die Konfiguration ein Kandidat für den Runtime-Dump (`TargetValue`, `Type`, `Category` je `ChallengeId`). Die echten Zahlen stehen erst im Dump, statisch sind sie **nicht** belegt.
- Referenzen auf `ChallengeManager` (Property `challengeManager`, Typ `ChallengeManager`): `LocalPlayer : SingletonPersistent<LocalPlayer>`, `PlayerUnlocksChecker`, `ChallengeCategoryButton+<>c__DisplayClass13_0`. `LocalPlayer.challengeManager` ist der Kandidat für den Plugin-Zugriff.
- `SingletonPersistent<T> : UnityEngine.MonoBehaviour` (Runtime.dll): `static T Instance { get; }` (Setter vorhanden, verboten). Statischer Zugriffsweg: `LocalPlayer.Instance.challengeManager`. **Offen:** ob `Instance` und `challengeManager` zur Laufzeit gesetzt sind, auch bei Co-op-Clients. Das klärt der Runtime-Dump.
- `LocalPlayer : SingletonPersistent<LocalPlayer>` (Runtime.dll, alle Properties mit Setter, Setter verboten). Lesend relevant für Coach und Debrief:
  - `ChallengeManager challengeManager`, `CharacterId selectedCharacter`, `bool isInitialized`
  - `HashSet<ElementType> infusedElements`, `HashSet<Objective> completedObjectives`, `HashSet<ArtifactType> collectedArtifacts`, `int totalCollectedArtifacts`
  - `List<CurseSelection> activeCurses`, `Action<int> OnCurseLevelChanged`
  - `int gold`, `Action<int> OnGoldChanged`, `int attemptedRunsCount`, `int playTimeMinutes`
  - `RunRecordWithLocalStats lastRunRecordWithLocalStats`, `UpgradeManager upgradeManager`, `WorldCompletionTracker worldCompletionTracker`
  - **Offen:** ob `selectedCharacter` dem Wizard des laufenden Runs entspricht oder nur der Menüauswahl. Ob `infusedElements` pro Run oder global gilt, ist ebenfalls offen. Beides klärt der Runtime-Dump.
- `enum ChallengeId` (Runtime.dll, vollständig 0–148):
  KillHydra=0, KillSquid=1, KillToad=2, FinishAnyWorldHard=3, TakeFriendlyFire=4, CorruptEnemies=5, DealAcidDamage=6, DealFireDamage=7, HitEnemiesWithIce=8, HitEnemiesWithLightning=9, PerformEveryInfusion=10, PerformInfusions=11, Die=12, UnlockAllUpgrades=13, UnlockFinalUpgrades1=14, UnlockFinalUpgrades2=15, UnlockUpgrades1=16, UnlockUpgrades2=17, CompleteEveryObjective=18, CompleteObjectives1=19, CompleteObjectives2=20, CompleteObjectives3=21, CompleteObjectives4=22, DetonateBellsAsBellMage=23, KillBossWithExplodeOnDeathAsBellMage=24, AugmentOrbManyTimesAsReginald=25, CastManyFallingStarsAsStarMage=26, CastManyShotgunsAtTheSameTimeAsCampanelli=27, ChooseLegendaryUpgradeAsReginald=28, CollectArtifactsAsBirdMage=29, CollectManyXPWithSingleMagnetAsPlantMage=30, CollectMushroomsAsSmithy=31, CompleteAllSkinChallenges=32, CompleteAnyWorldAsPlantMageWithoutHealthPickups=33, CompleteWorld3AsSunMage=34, CompleteWorld4AsMoonMage=35, CorruptYourselfWithTrailAsKeyMage=36, DealDamageUsingGeysersAsWizardKing=37, DealFireLightningAsHatty=38, DodgeBossAsSunMage=39, DoubleSizeOfTrailAsKeyMage=40, FightSquidInRiverAsStarMage=41, FreezeYourselfAsStarMage=42, HaveManyActiveSummonsAsFluteMage=43, HaveSummonsWithDifferentElementsAsFluteMage=44, HealTeammateWithBeamAsSmithy=45, HealTeammateWithFireAsSmithy=46, HitEnemiesWithSingleRifleAsWizardKing=47, HitLudwigAsHatty=48, HitStatuesWithArrowAsBirdMage=49, InfuseAllSpellsAsMoonMage=50, InfuseDarkDoubleAsReginald=51, InfuseLaserWithAcidDoubleAsLudwig=52, KillEnemiesInBushesAsHatty=53, KillEnemiesWithRespawnBeamAsWizardKing=54, PickUpHealthPotionWhenAtFullHealthAsPlantMage=55, ReviveTeammatesAsCampanelli=56, ReviveTeammatesWhileDownAsVampireMage=57, SacrificeEnemiesAsLudwig=58, StayOnIceAsSunMage=59, StealHealthFromSingleSlashAsVampireMage=60, StealHealthFromTeammateWhileHealingAsVampireMage=61, CompleteWorld1NightmareWithCurses=62, CompleteWorld2NightmareWithCurses=63, CompleteWorld3NightmareWithCurses=64, CompleteWorld4NightmareWithCurses=65, ReachPrestige1AsBirdMage=66, ReachPrestige1AsCampanelli=67, ReachPrestige1AsBellMage=68, ReachPrestige1AsFluteMage=69, ReachPrestige1AsHatty=70, ReachPrestige1AsKeyMage=71, ReachPrestige1AsLudwig=72, ReachPrestige1AsMoonMage=73, ReachPrestige1AsPlantMage=74, ReachPrestige1AsReginald=75, ReachPrestige1AsSmithy=76, ReachPrestige1AsStarMage=77, ReachPrestige1AsSunMage=78, ReachPrestige1AsVampireMage=79, ReachPrestige1AsWizardKing=80, ReachPrestige2AsBirdMage=81, ReachPrestige2AsCampanelli=82, ReachPrestige2AsBellMage=83, ReachPrestige2AsFluteMage=84, ReachPrestige2AsHatty=85, ReachPrestige2AsKeyMage=86, ReachPrestige2AsLudwig=87, ReachPrestige2AsMoonMage=88, ReachPrestige2AsPlantMage=89, ReachPrestige2AsReginald=90, ReachPrestige2AsSmithy=91, ReachPrestige2AsStarMage=92, ReachPrestige2AsSunMage=93, ReachPrestige2AsVampireMage=94, ReachPrestige2AsWizardKing=95, CompleteWorld1=96, CompleteWorld2=97, CompleteWorld3=98, CompleteWorld4=99, CompleteObjectivesInOneMission=100, DodgeFatalHit=101, FinishAnyWorldWithHighArmor=102, FinishAnyWorldWithHighCriticalDamage=103, InfuseEachSpellWithDifferentElementInOneMission=104, KillBossWithoutLuckUpgrades=105, KillEnemiesWhileRevivingTeammate=106, KillWhileStandingStill=107, MultipleLevelUpsInShortTime=108, MultipleLevelUpsWithoutTakingDamage=109, PickUpArtifacts1=110, PickUpArtifacts2=111, PickUpDifferentArtifacts=112, PickUpHealthPotionsWithinMinute=113, ReachFullHealthFromLowHealth=114, ReviveTeammates=115, SaveRerollsOnCommonUpgrades=116, StandStillALot=117, CastManyBeamsAtOnce=118, CastManyFallingStarsAtOnce=119, HitHuntTargetWithShotgun=120, HitManyTargetsAtOnceWithProximity=121, HitManyTargetsWithOneArrow=122, HitManyTargetsWithOneBoomerang=123, HitSingleTargetWithAll3BurstsFromSMG=124, HitMultipleCritsWithOneRifle=125, HitYourselfWithPlantExplosion=126, KillManyTargetsWithOneLaser=127, MakeCritRocksWithTrail=128, HitManyTargetsWithOneBell=129, StealHealthFromArtifactChestWithSlash=130, SummonsDealDamageWhileDead=131, CompleteAllWorldsHard=132, CompleteAllWorldsNightmare=133, CompleteAllWorldsNormal=134, UnlockBirdMage=135, UnlockCampanelli=136, UnlockBellMage=137, UnlockFluteMage=138, UnlockHatty=139, UnlockKeyMage=140, UnlockLudwig=141, UnlockMoonMage=142, UnlockPlantMage=143, UnlockSmithy=144, UnlockStarMage=145, UnlockSunMage=146, UnlockVampireMage=147, UnlockWizardKing=148
  - Die Charakternamen in den Literalen (BellMage, Reginald, Campanelli …) stimmen namentlich mit den Literalen von `CharacterId` überein (Abgleich der Namen, keine Laufzeitprüfung). Eine Zuordnung `ChallengeId` → `CharacterId` existiert statisch **nicht** als Feld. Sie ergibt sich nur aus dem Namen.
- `enum ChallengeType` (Runtime.dll): Increase=0, Highest=1
- `enum ChallengeCategory` (Runtime.dll): Missions=0, Wizards=1, Relics=2, Outfits=3, Miscellaneous=4, Spells=5, Prestige=6
- `enum CharacterId` (Runtime.dll, vollständig): Reginald=0, MoonMage=1, SunMage=2, KeyMage=3, Ludwig=4, Campanelli=5, Hatty=6, WizardKing=7, StarMage=8, Smithy=9, BirdMage=10, PlantMage=11, FluteMage=12, VampireMage=13, BellMage=14, TestCharacter=99999
- `enum ChallengeKey` (Runtime.dll, vollständig 1–105, Legacy-Fortschritt):
  UpgradeTier1=1, LegacyUpgradeTier2=2, LegacyUpgradeTier3=3, WorldCrystalFrostlands=4, WorldScorchedAbyss=5, DifficultyVerdantMeadowsHard=6, DifficultyVerdantMeadowsNightmare=7, DifficultyCrystalFrostlandsHard=8, DifficultyCrystalFrostlandsNightmare=9, DifficultyScorchedAbyssHard=10, DifficultyScorchedAbyssNightmare=11, InfusionLightning=12, InfusionAcid=13, InfusionIce=14, CharacterMoonMage=15, CharacterKeyMage=16, CharacterSunMage=17, CharacterLudwig=18, CharacterCampanelli=19, CharacterHatty=20, CharacterWizardKing=21, Artifact8=22, Artifact9=23, Artifact10=24, Skin1B=25, Skin1C=26, Skin2B=27, Skin2C=28, Skin3B=29, Skin3C=30, Skin4B=31, Skin4C=32, Skin5B=33, Skin5C=34, Skin6B=35, Skin6C=36, Skin7B=37, Skin7C=38, Skin8B=39, Skin8C=40, Artifact11=41, Artifact12=42, Artifact13=43, Artifact14=44, Artifact15=45, CharacterStarMage=46, Skin9B=47, Skin9C=48, CompleteVerdantMeadowsNightmare=49, CompleteCrystalFrostlandsNightmare=50, CompleteScorchedAbyssNightmare=51, CharacterSmithy=52, Skin10B=53, Skin10C=54, Skin3D=55, Skin7D=56, Skin8D=57, Skin9D=58, PeacefulModifier=59, EndlessModifier=60, SingleSpellModifier=61, CharacterBirdMage=62, Skin11B=63, Skin11C=64, CharacterPlantMage=65, Skin12B=66, Skin12C=67, Artifact16=68, Artifact17=69, Artifact18=70, Artifact19=71, Artifact20=72, InfusionDark=73, CharacterFluteMage=74, Skin13B=75, Skin13C=76, CharacterVampireMage=77, Skin14B=78, Skin14C=79, DefeatToadBoss=80, WorldAstralPlanes=81, DifficultyAstralPlanesHard=82, DifficultyAstralPlanesNightmare=83, CompleteAstralPlanesNightmare=84, Skin12D=85, Skin10D=86, Skin14D=87, Skin1D=88, Arrow=89, Beam=90, Boomerang=91, FallingStar=92, Laser=93, Plant=94, Proximity=95, Rifle=96, Shotgun=97, Slash=98, Smg=99, Summon=100, Trail=101, UpgradeTier2=102, UpgradeTier3=103, UpgradeTier4=104, UpgradeTier5=105
  - Der Wert 0 kommt nicht vor.

## Revive

- `IReviveManager`, `NullReviveManager` (Typnamen verifiziert)
- `ReviveManager : NetworkSingleton<ReviveManager>` (verifiziert)
  - `NetworkVariable<int> CurrentRevives { get; }`
  - `Action<int> OnTotalRevivesChanged { get; set; }`
  - `Action<int, int> OnCurrentRevivesChanged { get; set; }`
  - `Action<float> OnReviveTokenEarningChanged { get; set; }`
  - `List<PlayerReviveZone> _ReviveZones_k__BackingField { get; set; }`
  - `NetworkVariable<float> earningTokenStartTime { get; }`, `NetworkVariable<float> timeUntilReviveTokenEarned { get; }`
  - `ReviveZones { get; }` (`List<PlayerReviveZone>`)
  - `static bool AtLeastOnePlayerIsAlive()`
  - `bool RevivesLeft()`, `int CalculateTotalRevives()`, `void UseRevive()`
  - `void InitializeOnClientsRpc(int totalRevives)`
  - `void CurrentRevivesChanged(int previousValue, int newValue)`
  - Die Bedeutung von `CurrentRevives` als Anzahl der Revive-Cores ist **nicht bestätigt**. Der Name legt es nahe, im Code ist es nicht belegt. Bis zur Prüfung bleibt das Feld als `offen` markiert.
- `GameplayPlayerIdentity.RevivesPerformed` ist verifiziert.

### Infusionen und Spell-Ausrüstung (verifiziert)
- `SpellInfusionsTracker : Il2CppSystem.Object`
  - `int spellInfusions { get; set; }`, `ulong trackerClientId { get; set; }`, `IServerGameplayEventBus serverGameplayEvents { get; set; }`
  - `void StartTracking()`, `void StopTracking()`, `GameplayStatType GetStatType()`, `float GetStatValue()`
  - `void OnSpellInfused(OnSpellInfusedEventData eventData)`
- `SpellEquipper : NetworkBehaviour`
  - `PlayerStats stats { get; set; }`
  - `Action<SpellType> OnSpellEquipped { get; set; }`
  - `void EquipSpell(SpellItem spell)`, `void EquipSpell(SpellType spell)`
  - `void ProcessMessage(EquipSpellMessage message)`
  - RPCs (nicht für Lesezugriffe nutzen): `SendMessageToServerRpc(EquipSpellMessage)`, `SendMessageToClientsRpc(EquipSpellMessage)`

### Spell-Attribute und Schadensberechnung (verifiziert, `SpellAttributes : Il2CppSystem.Object`)
- Eigenschaften: `int Level`, `ElementType Element`, `int AmountOfInfusions`, `float TotalPerformedDamage`, `float StartTime`, `float TotalTime { get; }`, `float Dps { get; }`, `List<Stat> stats { get; set; }`
- Statisch: `float BaseSpellCriticalChance { get; set; }`, `float BaseSpellCriticalDamage { get; set; }`
- Methoden: `StatCalculationType GetStatCalculationType(SpellType spell, StatType stat)`, `void AddImprovement(StatModifier modifier)`, `float GetValue(StatType statType)`, `float GetValueWithExtraModifiers(StatType statType, Stat characterStat)`, `float GetDisplayValue(StatType statType)`, `float GetDisplayValueWithExtraModifiers(StatType statType, Stat characterStat)`, `float GetSumOfNonStartingModifiers(StatType statType)`, `void AddPerformedDamage(float performedDamage)`, `void SetElement(ElementType element)`
- `StatCalculationType` ist ein Enum (verifiziert): `PercentAdd = 0`, `Flat = 1`, `PercentAddLogarithmic = 2`.
  Welcher Stat welchen Typ nutzt, ist **offen**. Die Zuordnung steht in `GetStatCalculationType(SpellType, StatType)`, dessen Code noch nicht gelesen wurde.
- Soft-Cap-Werte und die Formeln in `GetValue` sind **offen**. Die Methoden existieren, ihr Code wurde nicht gelesen.

### Run-Zustand (verifiziert, `RunManager`)
- `float get_currentRunTimeInSeconds()`, `float get_currentCycleTimeInSeconds()`, `bool get_runHasStarted()`
- `float get_currentProgress()`, `int get_highestStrongerEnemiesCurseStacks()`
- `NetworkVariable<int> CurrentWave { get; set; }`, `NetworkVariable<int> CycleNumber { get; set; }`
- `int GetCurrentWave()`, `int GetCurrentCycle()`, `float GetCurrentRunTimeInSeconds()`, `float GetCurrentProgress()`, `float GetCurrentCycleTimeInSeconds()`
- `Action<int> OnCycleStarted { get; set; }`
- `RunConfiguration Configuration { get; }`, `TMP_Text waveInfoText { get; set; }`
- Nur Lesezugriff verwenden. `Progress()`, `StartRun()`, `StartNewCycle()`, `HandleBossKilled()` und die `*Rpc`-Methoden verändern den Spielzustand und werden nicht gehookt.

### Spielerverwaltung (verifiziert, `GameplayPlayerManager`)
- `List<GameplayPlayerIdentity> Identities { get; }`, `IGameplayPlayerIdentity LocalIdentity { get; }`
- `List<GameplayPlayer> TargetablePlayers { get; }`, `List<GameplayPlayer> AlivePlayers { get; }`
- `List<PlayerGhost> PlayerGhosts { get; }`, `List<PlayerRespawner> PlayerRespawners { get; }`
- `IGameplayPlayerIdentity GetClientIdentity(ulong clientId)`, `GameplayPlayer GetClientPlayer(ulong clientId)`
- `bool IsSinglePlayer()`, `bool IsPlayerInGame(ulong clientId)`, `float GetStatFor(ulong clientId, StatType statType)`
- `bool IsPlayerLocalPlayer(GameplayPlayer player)`
- `CharacterStatsData` (ScriptableObject) hat `int Revives`, `float HealthPercentageOnRevive`, `float ReviveZoneSize`.

### Phase-1-Nachtrag: Boss, Level, Revive, Run (verifiziert)

Quelle: Ausgabe von `tools/inspect-interop` gegen `BepInEx/interop/Runtime.dll`, Typen `PhaseManager`, `BossPhase`, `PartyLevelManager`, `PartyLevelState`, `ReviveManager`, `RunManager`, `GameplayPlayer`, `GameplayEndManager`.

- `PhaseManager : NetworkBehaviour`
  - `Action<int> OnPhaseChanged { get; set; }`, `BossPhase currentPhase { get; set; }`, `bool isPaused { get; set; }`
  - `HealthContainer healthContainer { get; set; }`, `List<BossPhase> bossPhases { get; set; }`
  - `BossPhase GetBossPhaseForHealthFactor(float currentHealth, float maxHealth)`
  - `void OnHealthChanged(float currentHealth, float maxHealth)` (Callback, nur Signatur gelesen)
- `BossPhase : NetworkBehaviour`
  - `float HealthThresholdForTransition { get; }`, `float healthThresholdForTransition { get; set; }`
  - `BossPhaseState state { get; set; }`, Enum `BossPhaseState : System.Enum` mit `int value__`. Literale (verifiziert): `Entering = 1`, `Executing = 2`, `Exiting = 3`.
- `PartyLevelManager : NetworkSingleton<PartyLevelManager>`
  - `int level { get; set; }`, `NetworkVariable<float> currentExperience { get; set; }`
  - `int GetLevel()`, `float GetGatheredExperience()`
  - `Action OnLevelUp { get; set; }`, `Action<PartyLevelState> OnExperienceChanged { get; set; }`
- `PartyLevelState : ValueType` (Struct, verifiziert)
  - `float CurrentExperience`, `float RequiredExperience`, `int Level` (Felder)
  - `Il2CppSystem.Object BoxIl2CppObject()`
- `ReviveManager : NetworkSingleton<ReviveManager>`
  - Bereits oben verifiziert. Zusätzlich bestätigt: `int CalculateTotalRevives()`, `bool RevivesLeft()`, `void UseRevive()`, `static bool AtLeastOnePlayerIsAlive()`.
  - `NetworkVariable<int> CurrentRevives` ist als Typ bestätigt. Die Bedeutung (Anzahl Revive-Cores) bleibt **offen**.
- `GameplayPlayer : NetworkBehaviour`
  - `PlayerHealthContainer healthContainer { get; set; }`, `PlayerMotor playerMotor { get; set; }`, `SpellTarget spellTarget { get; set; }`
  - `Action<GameplayPlayer> OnSpawned`, `OnLocalSpawned`, `OnDespawned`, `OnLocalDespawned` (je `{ get; set; }`)
  - `void OnPlayerDowned(bool _, DamageInfo __)` (Callback, nur Signatur gelesen)
- `RunManager : NetworkSingleton<RunManager>`
  - `float currentRunTimeInSeconds`, `float currentCycleTimeInSeconds`, `float currentProgress`, `bool runHasStarted` (je `{ get; set; }`)
  - `int highestStrongerEnemiesCurseStacks { get; set; }`
  - `NetworkVariable<int> CurrentWave { get; set; }`, `NetworkVariable<int> CycleNumber { get; set; }`
  - `Action<int> OnCycleStarted { get; set; }`, `Action<float> OnRunProgressed { get; set; }`
  - Nur Lesezugriff. Methoden, die den Spielzustand ändern, werden nicht gehookt.
- `GameplayEndManager : NetworkSingleton<GameplayEndManager>`
  - `Action<RunRecord> OnSetRunRecord`, `Action OnRunHasEnded`, `string MainMenu`, `string HostEndedRunMessage` (je `{ get; set; }`)
  - `List<ulong> clientIdsWhoQuit { get; set; }`, `bool IsEndingRun { get; set; }`, `bool runWasCompletedSuccessfully { get; set; }`
  - `void HandleEnd(RunEndReason runEndReason)`, `void HandleEndBossDefeated()`, `void HandleEndAllPlayersDied()`, `void HandleEndHostQuit()`, `void HandleEndDisconnect()`
  - `void SetRunRecord(RunRecord runRecord)`, `void ReturnToMainMenu()`, `static bool AreAnyPlayersRespawning()`
  - Datenquelle für Run-Ende und Todesursache (`RunEndReason`), nur Lesezugriff.

Weiterhin **offen**: Mana-Gain-Leader, Scroll-/Potion-/Magnet-Positionen, Arena-Geometrie, Soft-Cap-Werte, DPS-Formeln, Friendly-Fire-Flag pro Ereignis, Status-Timer.

### Debrief-Quelle: RunRecord, CachedStat, IFinalUpgrade (verifiziert)

Quelle: Ausgabe von `tools/inspect-interop` gegen `BepInEx/interop/Runtime.dll`.

- `RunRecord : Il2CppSystem.Object` (Lesezugriff auf die Properties)
  - `RunState State`, `World World`, `Difficulty Difficulty`
  - `float ProgressReached`, `int PlayTimeInSeconds`, `int LevelObtained`, `float TotalExperienceGathered`
  - `bool IsEndlessModeEnabled`, `int EndlessCycleNumber`, `int CompletedObjectives`
  - `List<PlayerRecord> PlayerRecords`
  - `RunRecordMessage ToMessage()`, `bool IsSuccessfulOrHasCompletedCycle()`, `bool WorldIsFinished()`, `bool IsEndlessWithCompletedCycle()`
  - `PlayerRecord` ist als Typ bestätigt, seine Felder sind **offen**.
- `CachedStat : Il2CppSystem.Object`
  - `StatType StatType`, `float Value`, `string DisplayText` (je `{ get; }`)
- `IFinalUpgrade : Il2CppObjectBase`
  - `void Initialize(ulong clientId)`
- Enum `StatType : System.Enum` (verifiziert, Literale aus der Ausgabe): `Damage = 0`, `Range = 1`, `FireRate = 2`, `Speed = 3`, `LifeTime = 4`, `DamageTickRate = 5`, `Size = 6`, `MovementSpeed = 7`, `MaxHealth = 8`, `Luck = 9`, `XPGain = 10`, `PickupRadius = 11`, `CriticalChance = 12`, `CriticalDamage = 13`, `Armor = 14`, `Dodge = 15`, `HealthRegeneration = 16`, `Rerolls = 17`, `ReviveSpeed = 18`, `Revives = 19`, `Projectiles = 20`, `HealOnDodge = 22`, `HealOnLevelUp = 23`, `DropChance = 24`, `TerrainSpeedMultiplier = 25`, `HitboxSizeMultiplier = 26`, `ElementWeaknessMultiplier = 27`, `ElementStrengthMultiplier = 30`, `HealingMultiplier = 33`, `XPGainOnDamageTaken = 34`, `HealthPotionAmountMultiplier = 35`, `ReviveZoneSize = 36`, `GoldGain = 37`, `HealthPercentageOnRevive = 38`, `Bans = 39`, `Pins = 40`.
- Die Werte 21, 28, 29, 31 und 32 erscheinen in der Ausgabe nicht. Sie bleiben **offen**, bis sie gelesen sind.
- Enum `RunState : System.Enum` (verifiziert): `IsSuccessful = 0`, `IsFailure = 1`, `IsAbandoned = 2`.
- Enum `World : System.Enum` (verifiziert, Quelle `Networking.Shared.dll`): `VerdantMeadows = 0`, `CrystalFrostlands = 1`, `ScorchedAbyss = 2`, `AstralPlanes = 3`.
- Enum `Difficulty : System.Enum` (verifiziert, Quelle `Networking.Shared.dll`): `Normal = 0`, `Hard = 1`, `Nightmare = 2`.

## Draft und Store (verifiziert, Phase 1)

Quelle: Ausgabe von `tools/inspect-interop` gegen `BepInEx/interop/Runtime.dll`, Typen `StoreManager`, `IReroller`, `ImprovementItem`, `CharacterImprovementItem`, `SpellImprovementItem`, `SpellInfusionData`, `ArtifactItem`, `StoreType`.

- Enum `StoreType : System.Enum` (verifiziert): `LevelUp = 0`, `Infusion = 1`, `Variant = 2`, `Artifact = 3`, `Debug = 4`. Er ist nicht identisch mit `StoreGenerationType`.
- `StoreManager : NetworkSingleton<StoreManager>` (verifiziert). Die Instanz kommt über die statische Property `Instance` der Basisklasse `NetworkSingleton<T>`.
  - `StoreGenerationType CurrentStoreType { get; }`. Der Dump meldet am Interface `set=False` und an der Klasse `set=True`. Das Plugin verwendet nur den Getter.
  - `void OfferStoreToAllPlayers(StoreType storeType)`
  - `bool IsFirstPlayerToChooseItem()`
  - `List<StoreItem> itemsCurrentlyInStore { get; set; }` (Il2CppSystem.Collections.Generic.List)
  - `List<ulong> playersWhoHaveMadeAChoice { get; set; }` (Il2CppSystem.Collections.Generic.List)
  - `bool IsShopPanelActive { get; set; }`
  - `Action OnEnterStore`, `Action OnExitStore`, `Action OnStoreNotRerolled`, `Action OnRerolled` (Il2CppSystem.Action, Getter und Setter)
  - `bool HasPlayersLeftToChoose()`
  - `int GetPlayersLeftToChooseCount()`
  - `bool IsPlayerLeftToChoose(ulong clientId)`
  - `IReroller GetReroller()`
  - `void UseReroll()`
- `IReroller` (verifiziert): `bool CanReroll()`, `bool RerollsAreAvailable()`, `string GetRerollInfoParameter()`, `string GetInfoTerm()`, `void UseReroll()`, `void ResetAfterStore()`
- `ImprovementItem : StoreItem` (verifiziert): `StatType Stat`, `float Value`, `RarityType Rarity` (je nur get)
- `CharacterImprovementItem : ImprovementItem` (verifiziert): `float statLimitForOffer { get; set; }`, `UnityEngine.Sprite Icon` (get)
- `SpellImprovementItem : ImprovementItem` (verifiziert): `SpellConfiguration Configuration` (get)
- `SpellInfusionData : StoreItemData` (verifiziert): `ElementType Element { get; set; }`, `SpellConfiguration Configuration { get; set; }`
- `ArtifactItem : StoreItem` (verifiziert): `ArtifactData Data` (get), `UnityEngine.Sprite Icon` (get)
- `SpellItem : StoreItem` (verifiziert, Dump `sb-members-4types.txt`): `SpellConfiguration Configuration` (nur get). Methoden: `bool IsEquivalentIgnoringRarity(StoreItem itemToCompare)`, `bool CanBeBanned()`, `bool CanBePinned()`, `EquipSpellMessage ToMessage()`.
- `SpellInfusionItem : StoreItem` (verifiziert): `ElementType Element` (nur get), `SpellConfiguration Configuration` (nur get), statisch `string SecondInfusionDescription` und `string DoubleInfusionDescription` (get/set). Methoden: `bool IsEquivalentIgnoringRarity(StoreItem itemToCompare)`, `bool CanBeBanned()`, `bool CanBePinned()`, `List<ElementType> GetElementsForTooltips(IProvideSpellInformation spellInformationProvider)`.
- `SpellVariantItem : StoreItem` (verifiziert): `SpellVariantData Data` (get/set). Methoden: `bool IsEquivalentIgnoringRarity(StoreItem itemToCompare)`, `bool CanBeBanned()`, `bool CanBePinned()`, `List<StatType> GetStatsForTooltips()`, `List<StatType> GetModifiedStatTypes()`.
- `SpellVariantData : StoreItemData` (verifiziert): `SpellConfiguration Configuration`, `SpellVariant SpellVariant`, `int RepeatAmount`, `List<StaticStatModifier> StatModifiers`, `List<float> DynamicStatModifierParameters`, `bool HideForSinglePlayer` (je get/set). Methode: `StoreItem GetStoreItem()`.
- `StoreItem : Il2CppSystem.Object` (verifiziert, Basisklasse): `string TitleEntry`, `string DescriptionEntry` (nur get), `int BanCost`, `int PinCost` (nur get). Methoden: `bool IsEquivalentIgnoringRarity(StoreItem itemToCompare)`, `bool CanBeBanned()`, `bool CanBePinned()`.
- `StoreItemData : UnityEngine.ScriptableObject` (verifiziert): `string TitleEntry`, `string DescriptionEntry`, `bool IsIncludedInDemo`, `bool Disabled` (je get/set). Methode: `bool IsContentAvailable()`. Die Listen sind `Il2CppSystem.Collections.Generic.List<T>`.
- Die Typen `SpellItem`, `SpellInfusionItem` und `SpellVariantItem` haben im Dump keine eigenen Felder fuer Rarity, Preis oder DPS. Solche Werte kommen nur aus der Basisklasse `StoreItem` oder aus der Laufzeit (Runtime-Dump) und bleiben bis dahin `unavailable`.

- `bool hasUsedRerollThisStore { get; set; }` auf `StoreManager` (verifiziert). Der Wert zeigt nur, ob in diesem Store bereits gerollt wurde. Er ist kein Zähler der verbleibenden Rerolls.
- `void RaiseOnItemPickedEvent(StoreItem chosenItem)` auf `StoreManager` (verifiziert, Signatur aus dem Dump). Das ist der Kandidat für den lesenden Postfix-Hook auf die Auswahl.
- Weitere verifizierte Auswahl-Methoden auf `StoreManager` (Signaturen aus dem Dump): `void ChooseShopItem(StoreItem chosenItem)`, `void ChooseSpell(SpellItem spell)`, `void ChooseSpellImprovement(SpellImprovementItem spellImprovement)`, `void ChooseSpellInfusion(SpellInfusionItem spellInfusion)`, `void ChooseSpellVariant(SpellVariantItem spellVariant)`, `void ChooseCharacterImprovement(CharacterImprovementItem characterImprovement)`, `void ChooseArtifact(ArtifactItem artifactItem)`, `void ChooseRevive()`.
- Reroll-Status auf `StoreManager` (verifiziert): `void ResetReroll()`, `bool HasRerollFinalUpgrade()`, `void CheckForUsedImprovementRerolls()`.
- Spieler-Auswahl-Status auf `StoreManager` (verifiziert): `List<ulong> GetPlayersLeftToChoose()`, `void SetChoiceCompleted()`, `void RemovePlayerFromChoosing(ulong clientId)`, `void ForceChoiceForRemainingPlayers()`.
- Rpc-Methoden auf `StoreManager` (verifiziert, nur Namen und Signaturen): `void EnterStoreRpc(StoreType storeType, int partyLevel)`, `void CloseStoreRpc()`, `void ExitStoreRpc()`, `void SetChoiceCompletedOnServerRpc(ulong clientId)`, `void ForceChoiceOnClientsRpc(Unity.Netcode.RpcParams _)`, `void SetChoosingPlayersRpc(ulong[] clientIds)`, `void WarnAboutKickOnClientsRpc(Unity.Netcode.RpcParams _)`, `void ShutdownOnClientsRpc(Unity.Netcode.RpcParams _)`. Die `Choose*`-Methoden und `RaiseOnItemPickedEvent` sind im Dump keine Rpc-Methoden.
- Ob die `Choose*`-Methoden und `RaiseOnItemPickedEvent` auf Clients laufen, ist nicht belegt. Bis dahin gilt die Auswahl als `host-only`.
- Die Parametertypen `SpellItem`, `SpellInfusionItem` und `SpellVariantItem` der `Choose*`-Methoden sind jetzt einzeln ausgelesen (Member siehe oben). Regel unveraendert: Sie dürfen im Plugin erst verwendet werden, wenn ihre Member im Dump stehen.
- `IEnumerator HandleMultiplayerStoreSelection()` auf `StoreManager` (verifiziert). Der Hook darauf ist nicht vorgesehen, weil es eine Coroutine ist.

**Offen:**
- Ob `RaiseOnItemPickedEvent` auf Clients ebenfalls läuft oder nur auf dem Host, ist nicht belegt. Bis dahin gilt die Auswahl als `host-only`.
- Die Anzahl der verbleibenden Rerolls pro Spieler ist nicht belegt. `StatType.Rerolls = 17` ist nur der Stat-Name. Der Wert wird nicht angezeigt, bis ein lesbares Feld gefunden ist.

## Laufzeit-Befunde (Runtime-Dump, verifiziert)

Quelle: `BepInEx/config/spellsight-runtime-dump.json`, `schemaVersion` 3, `gameVersion` 1.0.2.16727, `pluginVersion` 0.1.0. Ein Run als Host im Solo-Spiel, 18 Phasen: `run_start`, 5x `store_open`, 4x `store_close`, 7x `combat_sample`, `run_end`. Ein `session_end` fehlt, weil das Spiel nicht ueber das Menue beendet wurde.

- Enum `ElementType` (zur Laufzeit gelesen): `None = 0`, `Fire = 1`, `FireDouble = 2`, `Lightning = 3`, `LightningDouble = 4`, `FireLightning = 5`, `Acid = 6`, `AcidDouble = 7`, `AcidFire = 8`, `AcidLightning = 9`, `Ice = 10`, `IceDouble = 11`, `FireIce = 12`, `AcidIce = 13`, `IceLightning = 14`, `Dark = 15`, `DarkDouble = 16`, `DarkFire = 17`, `DarkLightning = 18`, `AcidDark = 19`, `DarkIce = 20`. Das sind 5 Basiselemente, 5 Doppel-Infusionen und 10 Mischungen.
- Enum `CharacterId` (zur Laufzeit gelesen): `Reginald = 0`, `MoonMage = 1`, `SunMage = 2`, `KeyMage = 3`, `Ludwig = 4`, `Campanelli = 5`, `Hatty = 6`, `WizardKing = 7`, `StarMage = 8`, `Smithy = 9`, `BirdMage = 10`, `PlantMage = 11`, `FluteMage = 12`, `VampireMage = 13`, `BellMage = 14`, `TestCharacter = 99999`.
- Enum `StoreGenerationType` (zur Laufzeit gelesen): `Improvement = 0`, `NewSpell = 1`, `Infusion = 2`, `Variant = 3`, `Artifact = 4`.
- Enum `RarityType` (zur Laufzeit gelesen): `Common = 0`, `Rare = 1`, `Epic = 2`, `Legendary = 3`.
- Enums `ChallengeType` (`Increase = 0`, `Highest = 1`) und `ChallengeCategory` (`Missions = 0`, `Wizards = 1`, `Relics = 2`, `Outfits = 3`, `Miscellaneous = 4`, `Spells = 5`, `Prestige = 6`) sind zur Laufzeit gelesen.
- `StatType` (36 Werte), `PlayerStatus`, `RunEndReason` und `RunState` stimmen zur Laufzeit mit den statisch verifizierten Literalen ueberein.
- Spieler: Bei `run_start` ist der `GameplayPlayer` noch nicht aufgeloest. Der Dump zeigt dann `isLocalPlayer: false`, `status: Respawning` und keine HP-Werte. Ab dem ersten `combat_sample` stehen `isLocalPlayer: true`, `Alive`, `maxHp` und `currentHp` (600/600) im Dump. Konsumenten muessen den Zustand vor dem Spawn als "noch nicht gespawnt" behandeln und duerfen ihn nicht als Tod werten.
- Revive: Pro Spieler ist nur `revivesPerformed` belegt. `CurrentRevives` erscheint im Dump nicht, die Revive-Cores bleiben **offen**.
- `PartyLevelManager`: `level` und `currentExperience` steigen im Run plausibel von 1 auf 6.
- Lokaler Spieler: `selectedCharacter`, `infusedElements`, `totalCollectedArtifacts` und `attemptedRunsCount` sind lesbar. `attemptedRunsCount` springt bei `run_end` von 86 auf 87. `infusedElements` (5 Eintraege inklusive `LightningDouble` und `FireLightning`) bleibt im ganzen Run gleich. Ob das eine dauerhafte Freischaltung oder der Zustand pro Run ist, bleibt **offen**, bis ein Run mit Infusion die Liste veraendert.
- Store: Beobachtete Typen in `itemsCurrentlyInStore` sind `SpellImprovementItem`, `CharacterImprovementItem` und `SpellItem`. Beobachtete Werte fuer `currentStoreType` sind `Improvement` und `NewSpell`. Infusions-, Varianten- und Artefakt-Stores kamen im Testlauf nicht vor.
  - `StoreItem.BanCost` und `PinCost` waren in allen Angeboten 1.
  - `ImprovementItem.Value` ist der Stat-Wert des Angebots (z. B. `Range` 15 Rare, `CriticalDamage` 35 Epic).
  - `CharacterImprovementItem.statLimitForOffer` ist meist -1, bei `Luck` 25 und bei `Dodge` 75. Das ist eine Angebotsgrenze. Ob es ein Soft-Cap ist, ist **nicht belegt**.
  - `SpellImprovementItem.Configuration` und `SpellItem.Configuration` serialisiert der Dumper nur als Typnamen `SpellConfiguration`. Eine Spell-ID ist nicht gelesen. Als Schluessel dient vorerst `TitleEntry` (z. B. `SpellName_Beam`).
  - `rerollsRemaining` ist `unavailable`. `hasUsedRerollThisStore` und `HasRerollFinalUpgrade()` waren im ganzen Run `false`.
  - Auf das letzte `store_open` folgte direkt `run_end` ohne `store_close`. Konsumenten muessen einen offenen Store bei Run-Ende schliessen.
- Challenges: 149 `challengeConfigurations` und 85 Fortschrittseintraege sind lesbar. Feldwerte und Getter-Ergebnisse (`targetValue` gegen `GetTargetValue()`, `value`/`isCompleted` gegen die Getter) stimmen in allen Faellen ueberein, es gab 0 Abweichungen.
- `run_end.runEndReason` ist im Dump `unavailable`, weil der Dumper den Grund nicht liest. Kandidat fuer einen lesenden Postfix ist `GameplayEndManager.HandleEnd(RunEndReason)` (Signatur verifiziert).
- **Nicht im Dump enthalten:** Soft-Cap-Werte, Stichproben von `SpellAttributes.GetValue`, `StatCalculationType` und Infusions-Tabellen. Diese Punkte bleiben **offen** und werden nicht angezeigt.

### Nachtrag: Singleton-Basis und Positionen (verifiziert im Interop-Dump `sb-all-runtime.txt`)

Singleton-Basistypen. Alle haben einen statischen Getter `get_Instance()`. Der Setter wird nie benutzt.

| Basistyp | Erbt von | Belegte Ableitungen (Zeile im Dump) |
|---|---|---|
| ``Singleton`1`` | `UnityEngine.MonoBehaviour` | `GameplayPlayerManager` (25237) |
| ``SingletonPersistent`1`` | `UnityEngine.MonoBehaviour` | `LocalPlayer` (35443) |
| ``NetworkSingleton`1`` | `Unity.Netcode.NetworkBehaviour` | `ArtifactManager` (1748), `EnemyMovementSnapshotBatcher` (19410), `ObjectiveDirector` (42512), `PartyLevelManager` (44644), `PickupSpawner` (45620), `RunManager` (55414), `StoreManager` (66320) |

Positionen (nur Getter, read-only):

| Ziel | Symbol | Hinweis |
|---|---|---|
| Spieler | `GameplayPlayerIdentity.CurrentPlayerPosition` (`Vector3`) | Pro Identity aus `GameplayPlayerManager.Identities` |
| Spieler (alternativ) | `GameplayPlayer.PlayerMotor` -> `PlayerMotor.GetPosition()` | `PlayerMotor : NetworkBehaviourWithSlowDown` |
| Gegner | statisch `Enemy.AllEnemies` (`List<Enemy>`) | Kein eigenes Positions-Member, Position ueber `transform.position` |
| Gegner (Netz-Snapshot) | `EnemyMovementSnapshot.Position` | Nur ueber `EnemyMovementSnapshotBatcher.currentBatch`, nicht genutzt |
| Boss-Flag | `EnemyHealthContainer.IsBoss` (`bool`) | Boss-HP-Quelle: `EndBossObjective.bossHealthContainer` (`HealthContainer`) |
| XP-Orbs | statisch `ExperienceOrb.AllOrbs` -> `ExperienceOrb.GetPosition()` | Zusaetzlich `PickupSpawner.Instance.orbs` |
| Health-/Magnet-Pickups | `HealthPickup.GetPosition()`, `MagnetPickup.GetPosition()` | Keine statische Liste. Instanzen nur ueber `FindObjectsOfType` (in `UnityEngine.CoreModule.dll` vorhanden) |
| Artefakt-Truhen | `ArtifactChestWithPickup.Transform` | Zusaetzlich `healthContainer` (`EnemyHealthContainer`) |
| Objective | `ObjectiveDirector.Instance.ActiveObjective`, `endBossObjective` | Positionsfeld am Objective nicht belegt |

- `UnityEngine.CoreModule.dll` ist in `SpellSightBridge.csproj` referenziert (Zeile 43). `transform.position` ist damit als Fallback nutzbar.
- Scroll-Truhen: Es gibt keinen eigenen Typ. `ScrollViewController` und `TitleScroller` gehoeren zur UI. Der Punkt bleibt **offen**.
- Explosionsschaden: `PlayerExplosionDamageInfo : ExplosionDamageInfo : DamageInfo` hat ein eigenes `OwnerClientId` (`ulong`). Bei Explosionen ist kein Spell lesbar, `spell` wird als `unavailable` gemeldet.
- Achsenzuordnung `Vector3` -> `Vec2` bleibt **offen** (siehe Abschnitt Radar), bis ein Positions-Probe die konstante Achse belegt.

## Offene Punkte (nicht implementieren, bevor sie gelesen sind)

| Datenpunkt | Status |
|---|---|
| Mana-Gain-Leader | offen. Typ oder Feld nicht gefunden. |
| Scrolls, Potions, Magnete, Artefakte offscreen (Positionen) | teilweise verifiziert. Health-Pickups, Magnete, XP-Orbs und Artefakt-Truhen sind belegt (siehe Nachtrag Positionen). Scrolls bleiben offen. |
| Arena-Geometrie | offen |
| Objectives, Boss-HP | teilweise verifiziert. `ObjectiveDirector.ActiveObjective`, `EndBossObjective.bossHealthContainer` und `EnemyHealthContainer.IsBoss` sind belegt. Die Objective-Position ist offen. |
| Trial Covenants, Wizard, Map | offen. `CharacterId` existiert. Die übrigen Typen nicht gelesen. |
| Host-Erkennung (`isHost`) | verifiziert, siehe Abschnitt Spieler (`NetworkManager.IsHost`) |
| Soft-Cap-Werte, DPS-Formeln | offen. Auch der Runtime-Dump (Schema 3) enthaelt keine Soft-Cap- oder Formeldaten. `statLimitForOffer` ist nur eine Angebotsgrenze. |
| Friendly-Fire-Flag pro Ereignis | offen |
| Status-Timer | offen |
| Quest-/Achievement-Fortschritt | teilweise verifiziert. 149 Challenge-Konfigurationen und 85 Fortschrittseintraege sind zur Laufzeit lesbar und konsistent. Die Zuordnung zu Wizard, Map und Covenant ist offen. |

Nicht verfügbare Werte melden die Plugin-Nachrichten als `unavailable` bzw. `host-only`. Es gibt keine Schätzungen und keine Fallback-Werte.