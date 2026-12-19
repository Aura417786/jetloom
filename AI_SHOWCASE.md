# Could the winner have made that turn?

*Jetloom 9 · Workflow story · Event Mini Game*

A pilot wins by ten after missing a gate. The other pilot cleared all 27. A spectator ought to be able to ask two questions. Was the harder route actually flyable? If the runner-up had pressed a fraction later, would it have mattered?

The build used OpenAI Codex extensively for design, implementation, test construction, analysis and iteration. JetBrains IntelliJ IDEA supplied the command-line formatter and inspections, its Java runtime and its bundled Kotlin compiler. The two example pilots are software controllers. The project does not report a human playtest or claim use of Junie, Air or GRID.

## 1  Give every gate a witness

A map of attractive curves leaves an important detail out. At the end of a successful gate, you may be flying too fast to make the next turn.

The [Java course compiler](track/src/jetloom/CourseCompiler.java) keeps a set of reachable altitude, velocity and button states. Every six 60 Hz ticks it tries holding and releasing, carries the resulting velocity forward and checks the nose against the next opening. The search retains a route with a short control sequence for the required centers. It runs twice. One pilot takes every blue center. The other takes the gold center whenever there is a choice. The browser plays the actual button transitions from [the compiled course](src/course.json).

| Route | Search transitions | Input changes | Centers | Points |
| --- | ---: | ---: | ---: | ---: |
| Blue | 2,432,834 | 45 | 27 | 5,040 |
| Gold | 2,134,448 | 43 | 27 | 5,760 |

These are constructive examples. They establish what is possible at these controls. They cannot tell us what a first-time player can do. The [sensitivity experiment](evidence/sensitivity.json) is a useful warning. Independently move the gold input times by up to three ticks, a window of 50 ms on either side. Across 600 synthetic trials, median hits fall from 27 to 22. That is why the first lesson offers a slower guided leg, and why a miss does not end a race.

In development, a guard exposed a course with too many alternate openings. The shipping course enforces three in each leg. Edge tests also covered extreme integer inputs. IntelliJ IDEA's formatter processed the Java project before those final revisions. **Compile course** and **Verify track** are included as IDE run configurations. The recorded build ran on the IDE's JetBrains Runtime with Java 17 as the compilation target, all javac warnings enabled and warnings treated as errors.

## 2  Change one thing

In the [selected duel](evidence/duel.json), Orange is behind by 70 after gate 25, leads by 75 at 26 and loses by 10 at 27. Blue broke the streak on 26 but landed a center diamond on 27. That final crossing was worth 230 against Orange's 145.

The [coach](src/coach.mjs) considers moving a press or release up to twelve ticks either way. It cannot change a previous gate or swap two input events. It ranks local improvements, replays at most 48 of those candidates from the start, and only presents a change if the gate **and** the finish improve. It can miss a better sequence. Sometimes there is no suggestion.

For Orange, move the press at tick 2,038 to 2,050. All other transitions stay in place. Orange finishes with 4,540 and wins by 120. In [the recorder](http://127.0.0.1:4329/lab.html#finish) the spectator can try every offset and reverse the claim. This is an exact replay experiment on a chosen example. It says nothing about the likelihood of that outcome in a crowd.

## 3  Ask a second reader

The browser has a conflict of interest. It writes the challenge and draws the result. A bug shared by those two paths might produce a perfect-looking replay.

[FlightAudit.kt](audit/FlightAudit.kt) reads the compact control code independently on the JVM. It uses the Java dynamics, which are separate from the browser implementation. The two implementations share the course and scoring specification. The batch build invokes the Kotlin compiler bundled with IntelliJ IDEA, then compares both readers on 1,111 valid and 214 damaged inputs. The valid flights account for 2,399,760 position, speed and score samples. The [recorded comparison](evidence/replay-parity.json) found zero mismatches.

The IDE inspection of the web client on an isolated mirror also caught three redundant imports, including two in the poster renderer. They were removed and the later XML report had no unused imports. A warning about missing inspection descriptions remained. An earlier Java scan hit an indexing error and a runtime crash. After indexing both mirrors before inspection, a disposable class triggered all five intended checks, including a zero divisor and a null dereference. The release copy produced two findings. One predicted that our state-limit guard would never fire. Raising one speed constant by one in a temporary copy made 874 parent indices lossy, and that very guard stopped the compiler. [Review the experiment](evidence/README.md#how-an-unreachable-check-earned-its-place).

## 4  Leave the booth ready for someone else

One automated test left a slow-motion turn unattended for 61 seconds. The old game was still showing the track. Adding a timeout alone produced the same failure. The very next check in the same frame saw the old idle duration and immediately launched the formation. The fix uses the refreshed home timer. [The booth regression](lab/browser/booth.mjs) now exercises both transitions.

At the booth, this work is mostly invisible. A visitor can see a ten-point finish, test the press that would have changed it and leave a challenge for the next visitor, without making an account.
