// Historical M1 data only. The request directory is configured locally.
using System;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Threading;
using NinjaTrader.Cbi;
using NinjaTrader.Data;
using NinjaTrader.NinjaScript;

namespace NinjaTrader.NinjaScript.AddOns
{
    public class DrlabMarketHistory : AddOnBase
    {
        private static readonly CultureInfo Invariant = CultureInfo.InvariantCulture;
        private DispatcherTimer timer;
        private Dispatcher dispatcher;
        private string root;
        private Request current;

        private sealed class Request
        {
            public string Id, Path;
            public DateTime Deadline;
            public BarsRequest Bars;
        }

        protected override void OnStateChange()
        {
            if (State == State.SetDefaults)
            {
                Name = "DR Lab Market History";
                Description = "Exports historical closed minute bars to the local DR Lab archive.";
            }
            else if (State == State.Active)
            {
                var app = System.Windows.Application.Current;
                if (app == null)
                    return;
                dispatcher = app.Dispatcher;
                dispatcher.BeginInvoke(new Action(Start));
            }
            else if (State == State.Terminated && dispatcher != null)
                dispatcher.BeginInvoke(new Action(Stop));
        }

        private void Start()
        {
            if (State != State.Active || timer != null)
                return;
            string config = System.IO.Path.Combine(NinjaTrader.Core.Globals.UserDataDir, "DRLabMarketArchive.txt");
            if (!File.Exists(config))
                return;
            root = File.ReadAllText(config).Trim();
            if (!System.IO.Path.IsPathRooted(root) || !Directory.Exists(System.IO.Path.Combine(root, "requests")))
                return;
            timer = new DispatcherTimer(TimeSpan.FromSeconds(8), DispatcherPriority.Background, Poll, dispatcher);
        }

        private void Stop()
        {
            if (timer != null)
            {
                timer.Stop();
                timer = null;
            }
            if (current != null)
            {
                var request = current;
                current = null;
                request.Bars?.Dispose();
                if (File.Exists(request.Path))
                    File.Move(request.Path, System.IO.Path.ChangeExtension(request.Path, ".req"));
            }
        }

        private string MarketConnection()
        {
            lock (Connection.Connections)
            {
                var feeds = Connection.Connections.Where(x => x.PriceStatus == ConnectionStatus.Connected).ToArray();
                if (feeds.Length == 1 && feeds[0].Options != null &&
                    feeds[0].Options.Name.IndexOf("OneUp", StringComparison.OrdinalIgnoreCase) >= 0)
                    return feeds[0].Options.Name;
            }
            return null;
        }

        private void Poll(object sender, EventArgs args)
        {
            if (current != null)
            {
                if (DateTime.UtcNow > current.Deadline)
                    Complete(current, "error", "provider timeout", null);
                return;
            }
            string connection = MarketConnection();
            if (connection == null)
                return;
            string directory = System.IO.Path.Combine(root, "requests");
            var ready = Directory.EnumerateFiles(directory, "*.req").OrderBy(x => x, StringComparer.Ordinal).FirstOrDefault();
            if (ready == null)
                return;
            var request = new Request
            {
                Id = System.IO.Path.GetFileNameWithoutExtension(ready).Split('-').Last(),
                Path = System.IO.Path.ChangeExtension(ready, ".work"),
                Deadline = DateTime.UtcNow.AddMinutes(3)
            };
            try { File.Move(ready, request.Path); }
            catch (IOException) { return; }
            current = request;
            try
            {
                File.SetLastWriteTimeUtc(request.Path, DateTime.UtcNow);
                var parts = File.ReadAllText(request.Path).Trim().Split('\t');
                DateTime first, last;
                if (parts.Length != 4 || parts[0] != request.Id ||
                    !Regex.IsMatch(parts[0], "^[a-f0-9]{32}$") ||
                    !Regex.IsMatch(parts[1], "^(NQ|ES|YM|MNQ|MES|MYM) (MAR|JUN|SEP|DEC)[0-9]{2}$") ||
                    !DateTime.TryParseExact(parts[2], "yyyy-MM-dd", Invariant, DateTimeStyles.None, out first) ||
                    !DateTime.TryParseExact(parts[3], "yyyy-MM-dd", Invariant, DateTimeStyles.None, out last) ||
                    first > last || last.Subtract(first).TotalDays > 30)
                    throw new InvalidDataException("invalid archive request");
                var instrument = Instrument.GetInstrument(parts[1]);
                var hours = TradingHours.Get("CME US Index Futures ETH");
                if (instrument == null || hours == null)
                    throw new InvalidOperationException("contract or ETH template unavailable");
                request.Bars = new BarsRequest(instrument, first, last);
                request.Bars.BarsPeriod = new BarsPeriod { BarsPeriodType = BarsPeriodType.Minute, Value = 1, MarketDataType = MarketDataType.Last };
                request.Bars.TradingHours = hours;
                request.Bars.LookupPolicy = LookupPolicies.Provider;
                request.Bars.MergePolicy = MergePolicy.DoNotMerge;
                request.Bars.Request((result, error, message) =>
                    dispatcher.BeginInvoke(new Action(() =>
                    {
                        if (request != current)
                            return;
                        try
                        {
                            bool ok = error == ErrorCode.NoError;
                            Complete(request, ok ? "ok" : "error", ok ? connection : error + " " + message,
                                     ok ? result.Bars : null);
                        }
                        catch (Exception e)
                        {
                            if (request == current)
                                Complete(request, "error", e.Message, null);
                        }
                    })));
            }
            catch (Exception e)
            {
                Complete(request, "error", e.Message, null);
            }
        }

        private void Complete(Request request, string state, string detail, Bars bars)
        {
            string result = System.IO.Path.Combine(root, "responses", request.Id + ".tsv");
            string temp = result + "." + Guid.NewGuid().ToString("N") + ".tmp";
            using (var writer = new StreamWriter(temp, false, new UTF8Encoding(false)))
            {
                writer.WriteLine(state + "\t" + (detail ?? "").Replace('\t', ' ').Replace('\r', ' ').Replace('\n', ' '));
                if (bars != null)
                {
                    var zone = NinjaTrader.Core.Globals.GeneralOptions.TimeZoneInfo;
                    var cutoff = DateTime.UtcNow;
                    for (int i = 0; i < bars.Count; i++)
                    {
                        var time = DateTime.SpecifyKind(bars.GetTime(i), DateTimeKind.Unspecified);
                        var utc = TimeZoneInfo.ConvertTimeToUtc(time, zone);
                        if (utc >= cutoff)
                            continue;
                        writer.WriteLine(string.Format(Invariant, "{0}\t{1:R}\t{2:R}\t{3:R}\t{4:R}",
                            new DateTimeOffset(utc).ToUnixTimeSeconds(), bars.GetOpen(i), bars.GetHigh(i), bars.GetLow(i), bars.GetClose(i)));
                    }
                }
            }
            if (!File.Exists(result))
                File.Move(temp, result);
            else
                File.Delete(temp);
            current = null;
            request.Bars?.Dispose();
            File.Delete(request.Path);
        }
    }
}
