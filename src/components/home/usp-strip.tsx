import React from "react";
import { Award, Gift, Truck, Heart } from "lucide-react";
import { Container } from "@/components/ui/container";
import { HomeStagger, HomeStaggerItem } from "@/components/home/home-motion";

export function UspStrip() {
  const uspItems = [
    {
      icon: Award,
      title: "Premium Quality",
      subtitle: "Finest ingredients",
    },
    {
      icon: Gift,
      title: "Beautiful Packaging",
      subtitle: "Perfect for every occasion",
    },
    {
      icon: Truck,
      title: "Secure Delivery",
      subtitle: "Across India",
    },
    {
      icon: Heart,
      title: "Dedicated Support",
      subtitle: "We're always here for you",
    },
  ];

  return (
    <section className="w-full bg-[#180d09] py-6 sm:py-8">
      <Container>
        <HomeStagger
          staggerDelay={0.07}
          className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 items-center"
        >
          {uspItems.map((item) => {
            const IconComp = item.icon;
            return (
              <HomeStaggerItem key={item.title} distance={14} duration={0.55}>
                <div className="group flex flex-col sm:flex-row items-center text-center sm:text-left gap-3.5 p-3 sm:px-6 rounded-sm transition-all duration-300 hover:bg-white/[0.03] hover:-translate-y-0.5">
                  <div className="w-11 h-11 rounded-full bg-[#2a140d] flex items-center justify-center text-[#c99d52] shrink-0 shadow-sm transition-all duration-300 group-hover:scale-110 group-hover:bg-[#3a1b12] group-hover:shadow-[0_0_18px_rgba(201,157,82,0.25)]">
                    <IconComp className="w-5 h-5 stroke-[1.75] transition-transform duration-300 group-hover:scale-105" />
                  </div>
                  <div className="flex flex-col">
                    <h4 className="font-heading text-sm sm:text-base  text-[#faf4f0] leading-snug">
                      {item.title}
                    </h4>
                    <p className="font-sans text-xs text-[#d0c4b8]/75 mt-0.5 font-normal">
                      {item.subtitle}
                    </p>
                  </div>
                </div>
              </HomeStaggerItem>
            );
          })}
        </HomeStagger>
      </Container>
    </section>
  );
}
