// Content for the "From blank file to production" scroll story at the top of the page.
// Seven scenes, each takes an equal share of the scroll. Text shows beside the laptop;
// `screen` picks what the laptop's display draws (see screen.js).

import { portfolioItems } from '../../lib/data';

export const SCENES = [
  {
    id: 'blank',
    label: 'Blank file',
    screen: 'blank',
    title: ['Hi, I’m', 'Vince.'],
    body: 'Full-stack software developer from Cordova, Cebu. Every project starts the same way: an empty file and a blinking cursor.',
  },
  {
    id: 'code',
    label: 'Code',
    screen: 'code',
    title: ['I write the code', 'behind the business.'],
    body: '7+ years building and maintaining web applications in C#, ASP.NET, .NET 8, SQL Server, React and SvelteKit.',
  },
  {
    id: 'layers',
    label: 'Architecture',
    screen: 'app',
    title: ['From the database', 'to the pixels.'],
    body: 'Data in SQL Server, logic in C# and .NET, APIs in ASP.NET Web API, interfaces in React and SvelteKit. I work on every layer, and on what connects them.',
  },
  {
    id: 'ship',
    label: 'Ship',
    screen: 'terminal',
    title: ['From commit', 'to production.'],
    body: 'Tests, builds and deploys, plus the nightly jobs that keep systems in sync. Git, Azure DevOps, Docker and Firebase.',
  },
  {
    id: 'ai',
    label: 'AI',
    screen: 'ai',
    title: ['Putting AI', 'to work.'],
    body: 'LLM features with OpenAI and Claude, structured JSON outputs, local models with Ollama, fine-tuned Llama models and speech-to-text with Whisper.',
  },
  {
    id: 'work',
    label: 'Work',
    screen: 'browser',
    title: ['Selected', 'work.'],
    body: '',
  },
  {
    id: 'hello',
    label: 'Hello, world',
    screen: 'hello',
    title: ['Let’s build', 'something.'],
    body: 'Scroll on to see my services, skills, projects and experience.',
  },
];

// The Work scene steps through these on the laptop's browser
export const STORY_PROJECTS = portfolioItems
  .filter((p) => p.featured)
  .slice(0, 4)
  .map((p) => ({
    title: p.title,
    image: p.image,
    url: p.href.replace(/^https?:\/\//, '').replace(/\/$/, ''),
    role: p.role || '',
    tags: p.tags || [],
  }));

// Typed in the editor during the Code scene: three C# files, one after another.
// Original example code in the style of the stack, not taken from any client project.
export const CODE_FILES = [
  {
    name: 'BalanceService.cs',
    lang: 'cs',
    code: `// Residents with rent due in the next 7 days
public async Task<List<BalanceDue>> GetDueThisWeekAsync()
{
    var today = DateTime.Today;

    return await _db.Balances
        .Where(b => b.DueDate >= today
                 && b.DueDate <= today.AddDays(7))
        .OrderBy(b => b.DueDate)
        .Select(b => new BalanceDue(
            b.Lease.Resident.FullName,
            b.Lease.LotNumber,
            b.AmountDue,
            b.DueDate))
        .ToListAsync();
}`,
  },
  {
    name: 'NightlySync.cs',
    lang: 'cs',
    code: `public async Task RunAsync(CancellationToken ct)
{
    var pipeline = new ResiliencePipelineBuilder()
        .AddRetry(new RetryStrategyOptions
        {
            MaxRetryAttempts = 3,
            BackoffType = DelayBackoffType.Exponential
        })
        .Build();

    await pipeline.ExecuteAsync(
        async token => await _sync.ImportTenantsAsync(token), ct);

    _log.LogInformation("Nightly sync finished");
}`,
  },
  {
    name: 'ResidentsController.cs',
    lang: 'cs',
    code: `[ApiController]
[Route("api/residents")]
public class ResidentsController : ControllerBase
{
    private readonly BalanceService _balances;

    public ResidentsController(BalanceService balances)
        => _balances = balances;

    [HttpGet("due-this-week")]
    public async Task<IActionResult> DueThisWeek()
    {
        var due = await _balances.GetDueThisWeekAsync();
        return due.Count == 0 ? NoContent() : Ok(due);
    }
}`,
  },
];

// The Ship scene's terminal: each line appears as the scroll reaches it
export const TERMINAL_LINES = [
  { cmd: 'git commit -m "Add resident balance report"', out: '[main 4f2c1a9] 3 files changed, 148 insertions(+)' },
  { cmd: 'git push origin main', out: '   9b1e0d2..4f2c1a9  main -> main' },
  { cmd: 'dotnet test', out: '✓ Passed: 128   Failed: 0   Skipped: 0' },
  { cmd: 'npm run build', out: '✓ Compiled successfully in 4.2s' },
  { cmd: 'firebase deploy --only hosting', out: '✓ Deploy complete' },
];

// The AI scene: a chat answer streams in, then a local model returns structured JSON
export const AI_CHAT = {
  prompt: 'Summarize today’s maintenance requests by priority.',
  answer:
    '3 urgent: a water leak at Lot 14, a broken gate sensor and a power outage in Block C. ' +
    '5 routine: two landscaping requests, a streetlight, a mailbox repair and a noise complaint. ' +
    'Suggested next step: send the plumbing crew to Lot 14 first.',
};

export const AI_LOCAL = {
  cmd: 'ollama run llama3.1',
  prompt: '>>> Classify: "Water is pooling under the sink at Lot 14"',
  json: '{ "category": "plumbing", "priority": "high", "lot": 14 }',
};

// The four layers that float out of the screen in the Architecture scene, front to back
export const LAYERS = [
  { name: 'UI', tech: 'React · SvelteKit', color: '#e2983d' },
  { name: 'API', tech: 'ASP.NET Web API · REST', color: '#5fb3ff' },
  { name: 'Logic', tech: 'C# · .NET 8 · Polly', color: '#9d8cff' },
  { name: 'Data', tech: 'SQL Server · T-SQL', color: '#4fd1a5' },
];
