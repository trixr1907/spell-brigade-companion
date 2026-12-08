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

Friendly Fire: Die Klasse `FriendlyFireDamageTakenEventArgs` existiert. Wie
`isFriendlyFire` pro Ereignis gesetzt wird, ist **offen**.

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
- `ChallengeManager : Il2CppSystem.Object`
  - `Action<ChallengeId> OnChallengeCompleted`
  - `Dictionary<ChallengeId, ChallengeProgress> ProgressForChallenges`
  - `bool IsCompleted(ChallengeId challenge)`, `float GetProgress(ChallengeId challenge)`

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

## Offene Punkte (nicht implementieren, bevor sie gelesen sind)

| Datenpunkt | Status |
|---|---|
| Mana-Gain-Leader | offen. Typ oder Feld nicht gefunden. |
| Scrolls, Potions, Magnete, Artefakte offscreen (Positionen) | offen. Die Typnamen existieren (`MagnetPickup`, `FloatableMagnet`, `HealthPotionCollectedEventArgs`), die Felder nicht. |
| Arena-Geometrie | offen |
| Objectives, Boss-HP | offen. `Objective`, `EndBossObjective`, `HuntTargetObjective` existieren. Felder nicht gelesen. |
| Trial Covenants, Wizard, Map | offen. `CharacterId` existiert. Die übrigen Typen nicht gelesen. |
| Host-Erkennung (`isHost`) | verifiziert, siehe Abschnitt Spieler (`NetworkManager.IsHost`) |
| Soft-Cap-Werte, DPS-Formeln | offen |
| Friendly-Fire-Flag pro Ereignis | offen |
| Status-Timer | offen |
| Quest-/Achievement-Fortschritt | offen. `ChallengeManager.ProgressForChallenges` ist verifiziert, die Zuordnung zu Quests noch nicht. |

Nicht verfügbare Werte melden die Plugin-Nachrichten als `unavailable` bzw. `host-only`. Es gibt keine Schätzungen und keine Fallback-Werte.