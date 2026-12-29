import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getFavourites, getProducts } from "../../api/catalog";
import { getApprovedReviews } from "../../api/reviews";
import type { Product, Review } from "../../api/types";
import { ErrorState } from "../../components/ErrorState";
import { FavouriteCard } from "../../components/FavouriteCard";
import { FeedbackForm } from "../../components/FeedbackForm";
import { LoadingState } from "../../components/LoadingState";
import { ReviewCard } from "../../components/ReviewCard";

export function HomePage() {
  const [favourites, setFavourites] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [productCount, setProductCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    Promise.all([getFavourites(), getApprovedReviews(), getProducts()])
      .then(([favouriteData, reviewData, products]) => {
        if (cancelled) {
          return;
        }
        setFavourites(favouriteData);
        setReviews(reviewData);
        setProductCount(products.length);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load the home page");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main>
      <section className="wrap" style={{ paddingTop: 0 }}>
        <div className="hero-card">
          <div className="hero-copy-block">
            <span className="delivery-pill">Free delivery on every order</span>
            <h1>
              Good things come in <span>small bites.</span>
            </h1>
            <p className="hero-lead">
              Fresh dry fruits and seeds in 100 g, 250 g, 500 g and 1 kg packs. Pick a
              weight, place your order, and we will deliver.
            </p>
            <p className="hero-lead-mobile">
              Fresh dry fruits and seeds in 100 g to 1 kg packs.
            </p>
            <div className="hero-art-mobile" aria-hidden="true">
              <img src="/brand/hero-pumpkin.svg" alt="" />
              <img src="/brand/hero-almonds.svg" alt="" />
              <img src="/brand/hero-raisins.svg" alt="" />
            </div>
            <div className="hero-actions">
              <Link className="btn btn-gold" to="/shop">
                Shop all products
              </Link>
              <a className="btn btn-ghost hero-see-combos" href="#combos">
                See combos
              </a>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <img className="hero-art-almonds" src="/brand/hero-almonds.svg" alt="" />
            <img className="hero-art-raisins" src="/brand/hero-raisins.svg" alt="" />
            <img className="hero-art-pumpkin" src="/brand/hero-pumpkin.svg" alt="" />
          </div>
        </div>
      </section>

      {loading ? (
        <div className="section">
          <LoadingState label="Loading the shop…" />
        </div>
      ) : null}

      {error ? (
        <div className="section">
          <ErrorState message={error} />
        </div>
      ) : null}

      {!loading && !error ? (
        <section className="section">
          <div className="section-head">
            <h2>Everyday favourites</h2>
            <Link className="text-link view-all-link" to="/shop">
              View all {productCount} →
            </Link>
          </div>
          <div className="favourites-grid">
            {favourites.map((product) => (
              <FavouriteCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="section" id="combos">
        <div className="combo-panel">
          <div className="combo-copy">
            <h2>Combo packs, kept separate</h2>
            <p className="combo-copy-desktop">
              Each item comes in its own pack, not mixed. A 2-item 100 g combo is 50 g
              of each. Six combos, from ₹60.
            </p>
            <p className="combo-copy-mobile">
              Each item comes in its own pack. A 2-item 100 g combo is 50 g + 50 g. Six
              combos, from ₹60.
            </p>
            <Link className="btn btn-green combo-explore-desktop" to="/shop?type=combo">
              Explore combos
            </Link>
          </div>
          <div className="combo-art">
            <img src="/brand/combo-pumpkin-dates.svg" alt="Pumpkin seed and date combo" />
            <img src="/brand/combo-four.svg" alt="Four ingredient combo" />
            <img src="/brand/combo-six.svg" alt="Six ingredient combo" />
          </div>
          <Link className="btn btn-green combo-explore-mobile" to="/shop?type=combo">
            Explore combos
          </Link>
        </div>
      </section>

      <section className="section steps-section">
        <div className="step">
          <h3>1. Choose</h3>
          <p>Pick your dry fruits and the pack size you need.</p>
        </div>
        <div className="step">
          <h3>2. Order</h3>
          <p>Share your name, contact and address. No account needed.</p>
        </div>
        <div className="step">
          <h3>3. Confirm</h3>
          <p>We call or WhatsApp you before dispatch.</p>
        </div>
      </section>

      {!loading && !error ? (
        <div className="home-lower">
          {reviews.length ? (
            <section className="reviews-block">
              <h2>What customers say</h2>
              <div className="rv">
                <div className="rv-track">
                  {reviews.map((review) => (
                    <ReviewCard key={review.id} review={review} />
                  ))}
                  <div aria-hidden="true" className="rv-copy">
                    {reviews.map((review) => (
                      <ReviewCard key={`copy-${review.id}`} review={review} />
                    ))}
                  </div>
                </div>
              </div>
            </section>
          ) : null}
          <FeedbackForm />
        </div>
      ) : null}
    </main>
  );
}
